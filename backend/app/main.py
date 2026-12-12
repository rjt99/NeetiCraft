"""NeetiCraft backend — FastAPI app with JWT auth over SQLite."""
from contextlib import asynccontextmanager
import json

import httpx

from fastapi import Depends, FastAPI, HTTPException, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.orm import Session

from . import chat_agent, job_store
from .agents import build_knowledge_graph, get_pipeline_tiers, run_pipeline
from .auth import create_access_token, get_current_user, hash_password, verify_password
from .config import (
    BACKEND_ROOT,
    CORS_ALLOW_ORIGINS,
    DEFAULT_ADMIN_PASSWORD,
    DEFAULT_ADMIN_USERNAME,
    add_model_entry,
    add_models_batch,
    delete_model_entry,
    load_model_config,
    reset_session_openrouter_key,
    set_default_model_entry,
    set_session_openrouter_key,
)
from .data_config.eligibility import match_schemes_for_citizen
from .data_config.policies import get_explore_policies, stream_explore_policies
from .database import Base, SessionLocal, engine, get_db
from .models import Feedback, Job, LoginEvent, User, Workflow, utcnow
from .schemas import (
    ChatRequest,
    ChatResponse,
    CitizenProfileRequest,
    ExplorePoliciesOut,
    FeedbackCreate,
    FeedbackOut,
    JobDetail,
    JobOut,
    LoginEventOut,
    LoginRequest,
    ModelBatchCreateRequest,
    ModelCreateRequest,
    ModelDefaultRequest,
    PolicyCardOut,
    SchemeMatchOut,
    TokenResponse,
    UserOut,
    WorkflowCreate,
    WorkflowOut,
)


def seed_default_admin() -> None:
    with SessionLocal() as db:
        exists = db.scalar(select(User).where(User.username == DEFAULT_ADMIN_USERNAME))
        if not exists:
            db.add(User(
                username=DEFAULT_ADMIN_USERNAME,
                password_hash=hash_password(DEFAULT_ADMIN_PASSWORD),
                role="admin",
            ))
            db.commit()


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    seed_default_admin()
    yield


app = FastAPI(title="NeetiCraft API", version="0.2.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ALLOW_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def bind_openrouter_session_key(request: Request, call_next):
    """Use caller-supplied X-OpenRouter-Key for this request only, else .env."""
    tok = set_session_openrouter_key(request.headers.get("X-OpenRouter-Key"))
    try:
        return await call_next(request)
    finally:
        reset_session_openrouter_key(tok)


@app.get("/health")
def health():
    return {"status": "ok"}


@app.get("/config")
def server_config():
    """Runtime settings the UI displays — default model and backend pipeline tiers."""
    return {
        "model": load_model_config()["default"],
        "tiers": get_pipeline_tiers(),
    }


@app.get("/models")
def list_models():
    """The OpenRouter models a user can pick from (model_config.json)."""
    return load_model_config()


@app.post("/models", status_code=status.HTTP_201_CREATED)
def add_model(body: ModelCreateRequest, _: User = Depends(get_current_user)):
    """Add or update an OpenRouter model in model_config.json."""
    model_id = body.id.strip()
    if not model_id:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Model ID is required")
    return add_model_entry(model_id, body.label, body.note, body.set_as_default)


@app.get("/models/openrouter-free")
def list_openrouter_free_models(_: User = Depends(get_current_user)):
    """Fetch live free models from OpenRouter API for the model picker modal."""
    try:
        resp = httpx.get("https://openrouter.ai/api/v1/models", timeout=20.0)
        resp.raise_for_status()
        raw_models = resp.json().get("data", [])
    except httpx.HTTPError as exc:
        raise HTTPException(
            status.HTTP_502_BAD_GATEWAY,
            f"Failed to fetch models from OpenRouter: {exc}",
        ) from exc

    free_models = []
    for item in raw_models:
        mid = item.get("id", "")
        pricing = item.get("pricing") or {}
        is_free = mid.endswith(":free") or (
            str(pricing.get("prompt", "")) == "0"
            and str(pricing.get("completion", "")) == "0"
        )
        if not is_free or not mid:
            continue
        arch = item.get("architecture") or {}
        free_models.append({
            "id": mid,
            "name": item.get("name") or mid,
            "context_length": item.get("context_length") or 0,
            "description": (item.get("description") or "").strip(),
            "modality": arch.get("modality") or "",
        })

    free_models.sort(key=lambda m: m["name"].lower())
    return {"models": free_models}


@app.post("/models/batch", status_code=status.HTTP_201_CREATED)
def add_models_in_batch(body: ModelBatchCreateRequest, _: User = Depends(get_current_user)):
    """Add multiple OpenRouter models to model_config.json without changing default."""
    if not body.models:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "No models selected")
    return add_models_batch([m.model_dump() for m in body.models])


@app.put("/models/default")
def set_default_model(body: ModelDefaultRequest, _: User = Depends(get_current_user)):
    """Set the main OpenRouter model used for processing in model_config.json."""
    try:
        return set_default_model_entry(body.id.strip())
    except ValueError as exc:
        raise HTTPException(status.HTTP_404_NOT_FOUND, str(exc)) from exc


@app.delete("/models")
def remove_model(id: str, _: User = Depends(get_current_user)):
    """Remove an OpenRouter model from model_config.json."""
    try:
        return delete_model_entry(id.strip())
    except ValueError as exc:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, str(exc)) from exc


# ---------- Auth ----------

@app.post("/auth/login", response_model=TokenResponse)
def login(body: LoginRequest, request: Request, db: Session = Depends(get_db)):
    user = db.scalar(select(User).where(User.username == body.username))
    if user is None or not verify_password(body.password, user.password_hash):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Incorrect username or password")

    user.last_login_at = utcnow()
    db.add(LoginEvent(user_id=user.id, client=request.headers.get("user-agent")))
    db.commit()

    return TokenResponse(
        access_token=create_access_token(user),
        username=user.username,
        role=user.role,
    )


@app.get("/auth/me", response_model=UserOut)
def me(current: User = Depends(get_current_user)):
    return current


@app.get("/auth/logins", response_model=list[LoginEventOut])
def login_history(current: User = Depends(get_current_user), db: Session = Depends(get_db)):
    events = db.scalars(
        select(LoginEvent)
        .where(LoginEvent.user_id == current.id)
        .order_by(LoginEvent.logged_in_at.desc())
        .limit(50)
    )
    return list(events)


# ---------- Landing-page policy list ----------

@app.get("/policies", response_model=ExplorePoliciesOut)
async def list_landing_policies(
    refresh: bool = False,
    current: User = Depends(get_current_user),
):
    return await get_explore_policies(force_refresh=refresh)


@app.get("/policies/stream")
async def stream_landing_policies(current: User = Depends(get_current_user)):
    return StreamingResponse(
        stream_explore_policies(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )


# ---------- Analysis (OpenRouter agent pipeline, SSE stream) ----------

class AnalysisRequest(BaseModel):
    policy: str
    model: str | None = None
    # When set, resume this existing job (reusing its completed stage outputs)
    # instead of creating a fresh one — powers "retry from the failed agent".
    job_id: str | None = None


@app.post("/analysis/stream")
async def analysis_stream(
    body: AnalysisRequest,
    current: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    policy = body.policy.strip()
    if not policy:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Policy query is empty")

    if body.job_id:
        job = _owned_job(body.job_id, current, db)  # 404s if not the caller's job
    else:
        job = job_store.create_job(policy, current.id)

    return StreamingResponse(
        run_pipeline(policy, current.id, job.job_id, body.model),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )


# ---------- Jobs (SQLite metadata + on-disk artifacts under jobs/<job_id>/) ----------

def _owned_job(job_id: str, current: User, db: Session) -> Job:
    """Fetch a job, 404-ing if it doesn't exist *or* belongs to someone else —
    the same response either way, so job ids of other users aren't probeable."""
    job = db.get(Job, job_id)
    if job is None or job.user_id != current.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Job not found")
    return job


@app.get("/jobs", response_model=list[JobOut])
def list_jobs(current: User = Depends(get_current_user), db: Session = Depends(get_db)):
    stmt = select(Job).where(Job.user_id == current.id).order_by(Job.created_at.desc())
    jobs = list(db.scalars(stmt))
    kept: list[Job] = []
    deleted = False
    for job in jobs:
        if job_store.job_dir(job.job_id).is_dir():
            kept.append(job)
        else:
            db.delete(job)
            deleted = True
    if deleted:
        db.commit()
    return kept


@app.get("/jobs/{job_id}", response_model=JobDetail)
def get_job(job_id: str, current: User = Depends(get_current_user), db: Session = Depends(get_db)):
    job = _owned_job(job_id, current, db)
    return JobDetail(
        job=JobOut.model_validate(job),
        state=job_store.read_state(job_id),
        files=job_store.list_files(job_id),
    )


@app.get("/jobs/{job_id}/log")
def get_job_log(job_id: str, current: User = Depends(get_current_user), db: Session = Depends(get_db)):
    _owned_job(job_id, current, db)
    return {"log": job_store.read_log(job_id)}


@app.get("/jobs/{job_id}/outputs/{stage}")
def get_job_stage_output(
    job_id: str, stage: str,
    current: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    _owned_job(job_id, current, db)
    data = job_store.read_stage_output(job_id, stage)
    if data is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Stage output not found")
    return data


@app.get("/jobs/{job_id}/report")
def get_job_report(job_id: str, current: User = Depends(get_current_user), db: Session = Depends(get_db)):
    _owned_job(job_id, current, db)
    report = job_store.read_report(job_id)
    if report is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Report not available yet")
    if "knowledgeGraph" not in report:
        kg = job_store.read_knowledge_graph(job_id)
        if kg is None:
            nodes, edges = build_knowledge_graph(report)
            job_store.save_knowledge_graph(job_id, nodes, edges)
            kg = {"nodes": nodes, "edges": edges}
        report["knowledgeGraph"] = kg
    return report


@app.get("/jobs/{job_id}/knowledge-graph")
def get_job_knowledge_graph(job_id: str, current: User = Depends(get_current_user), db: Session = Depends(get_db)):
    _owned_job(job_id, current, db)
    kg = job_store.read_knowledge_graph(job_id)
    if kg is None:
        report = job_store.read_report(job_id)
        if report is None:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Knowledge graph not available yet")
        nodes, edges = build_knowledge_graph(report)
        job_store.save_knowledge_graph(job_id, nodes, edges)
        kg = {"nodes": nodes, "edges": edges}
    return kg


# ---------- Chat over one job's folder (deepagents, filesystem-scoped) ----------

@app.post("/jobs/{job_id}/chat", response_model=ChatResponse)
async def chat_with_job(
    job_id: str,
    body: ChatRequest,
    current: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Answer a question about a job using only the files under jobs/<job_id>/.

    Ownership is checked here; the agent's filesystem backend is then rooted at
    that one folder, so the scope can't widen even if the model asks it to.
    """
    _owned_job(job_id, current, db)
    message = body.message.strip()
    if not message:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Message is empty")
    try:
        reply = await chat_agent.answer(
            job_id, message, [turn.model_dump() for turn in body.history],
        )
    except Exception as exc:  # model/network/tool errors of any shape
        raise HTTPException(
            status.HTTP_502_BAD_GATEWAY, f"Chat agent failed: {type(exc).__name__}",
        ) from exc
    return ChatResponse(reply=reply)


# ---------- Citizen Scheme Eligibility Engine ----------

@app.post("/eligibility/check", response_model=list[SchemeMatchOut])
def check_citizen_eligibility(
    profile: CitizenProfileRequest,
    current: User = Depends(get_current_user),
):
    """Evaluates citizen parameters against statutory eligibility gates across Central and State schemes."""
    return match_schemes_for_citizen(profile.model_dump())

@app.get("/workflows", response_model=list[WorkflowOut])
def list_workflows(
    category: str | None = None,
    current: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    stmt = select(Workflow).where(Workflow.user_id == current.id)
    if category:
        stmt = stmt.where(Workflow.category == category)
    return list(db.scalars(stmt.order_by(Workflow.updated_at.desc())))


@app.post("/workflows", response_model=WorkflowOut, status_code=status.HTTP_201_CREATED)
def create_workflow(
    body: WorkflowCreate,
    current: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    wf = Workflow(user_id=current.id, name=body.name, category=body.category, payload=body.payload)
    db.add(wf)
    db.commit()
    db.refresh(wf)
    return wf


# ---------- User Feedback (SQLite + append-only JSONL log) ----------

FEEDBACK_LOG_FILE = BACKEND_ROOT / "feedback_logs.jsonl"


@app.get("/feedback", response_model=list[FeedbackOut])
def list_feedback(
    current: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    stmt = select(Feedback)
    if current.role != "admin":
        stmt = stmt.where(Feedback.user_id == current.id)
    stmt = stmt.order_by(Feedback.created_at.desc()).limit(100)
    return list(db.scalars(stmt))


@app.post("/feedback", response_model=FeedbackOut, status_code=status.HTTP_201_CREATED)
def submit_feedback(
    body: FeedbackCreate,
    current: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    message = body.message.strip()
    if not message:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Feedback message cannot be empty")
    category = (body.category or "General").strip()[:48] or "General"
    subject = (body.subject or "").strip()[:160]

    item = Feedback(
        user_id=current.id,
        username=current.username,
        category=category,
        rating=body.rating,
        subject=subject,
        message=message,
    )
    db.add(item)
    db.commit()
    db.refresh(item)

    log_entry = {
        "id": item.id,
        "user_id": current.id,
        "username": item.username,
        "category": item.category,
        "rating": item.rating,
        "subject": item.subject,
        "message": item.message,
        "created_at": item.created_at.isoformat() if item.created_at else None,
    }
    with FEEDBACK_LOG_FILE.open("a", encoding="utf-8") as fh:
        fh.write(json.dumps(log_entry, ensure_ascii=False) + "\n")

    return item
