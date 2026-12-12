"""Pydantic request/response schemas."""
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class LoginRequest(BaseModel):
    username: str
    password: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    username: str
    role: str


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    username: str
    role: str
    created_at: datetime
    last_login_at: datetime | None


class LoginEventOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    logged_in_at: datetime
    client: str | None


class WorkflowCreate(BaseModel):
    name: str
    category: str
    payload: str | None = None


class WorkflowOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    category: str
    status: str
    payload: str | None
    created_at: datetime
    updated_at: datetime


class JobOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    job_id: str
    policy_query: str
    policy_name: str | None
    category: str | None
    status: str
    current_stage: str | None
    folder_path: str
    error_message: str | None
    created_at: datetime
    updated_at: datetime


class JobDetail(BaseModel):
    job: JobOut
    state: dict | None
    files: list[str]


class ChatTurn(BaseModel):
    role: Literal["user", "assistant"]
    content: str


class ChatRequest(BaseModel):
    message: str
    # Prior turns, oldest first. The client owns the transcript — the server
    # keeps no chat state between requests.
    history: list[ChatTurn] = Field(default_factory=list)


class ChatResponse(BaseModel):
    reply: str


class PolicyCardOut(BaseModel):
    name: str
    sector: str
    news_points: list[str]
    source_url: str | None = None


class ExplorePoliciesOut(BaseModel):
    last_fetched_at: str | None = None
    policies: list[PolicyCardOut]


# ---------- Citizen Scheme Eligibility Schemas ----------

class CitizenProfileRequest(BaseModel):
    state: str = ""
    district: str = ""
    occupation: str = "farmer"  # farmer / labour / artisan / entrepreneur / street vendor / unemployed / student / other
    annual_income: float | None = None
    land_acres: float | None = None
    caste: str = "general"  # general / obc / sc / st / ews
    gender: str = "all"  # male / female / other / all
    age: int = 30
    has_bpl: bool = False
    has_disability: bool = False


class SchemeMatchOut(BaseModel):
    scheme_id: str
    name: str
    ministry: str
    category: str
    benefit: str
    description: str
    fit_score: int
    match_reasons: list[str]
    application_steps: list[str]
    exclusions: list[str]


# ---------- Model Configuration Schemas ----------

class ModelCreateRequest(BaseModel):
    id: str
    label: str
    note: str = ""
    set_as_default: bool = False


class ModelDefaultRequest(BaseModel):
    id: str


class ModelBatchItem(BaseModel):
    id: str
    label: str
    note: str = ""


class ModelBatchCreateRequest(BaseModel):
    models: list[ModelBatchItem]


class FeedbackCreate(BaseModel):
    category: str = "General"
    rating: int | None = Field(default=None, ge=1, le=5)
    subject: str = ""
    message: str


class FeedbackOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    username: str
    category: str
    rating: int | None
    subject: str
    message: str
    created_at: datetime
