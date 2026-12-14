"""Pydantic schemas for request validation and API responses."""

from datetime import date, datetime
from decimal import Decimal
from typing import Literal
from pydantic import BaseModel, ConfigDict, Field


UserRole = Literal["ADMIN", "TEACHER", "PARENT"]
AttendanceStatus = Literal["PRESENT", "ABSENT", "LATE"]
MealStatus = Literal["All", "Half", "None"]
InvoiceStatus = Literal["PAID", "PENDING", "OVERDUE"]
LeaveStatus = Literal["PENDING", "APPROVED", "REJECTED"]
EnquiryStatus = Literal["NEW", "CONTACTED", "VISITED", "ENROLLED", "CLOSED"]


class TokenResponse(BaseModel):
    """JWT login response."""

    access_token: str
    token_type: str = "bearer"
    user: "UserOut"


class LoginRequest(BaseModel):
    """Email + password login payload."""

    email: str
    password: str


class ChangePasswordRequest(BaseModel):
    """Authenticated user password change payload."""

    current_password: str = Field(min_length=1)
    new_password: str = Field(min_length=6, max_length=100)


class UserBase(BaseModel):
    full_name: str = Field(min_length=2, max_length=120)
    email: str = Field(min_length=3, max_length=180)
    phone: str = Field(min_length=5, max_length=30)
    role: UserRole


class UserCreate(UserBase):
    password: str = Field(min_length=6, max_length=100)


class UserUpdate(BaseModel):
    full_name: str | None = Field(default=None, min_length=2, max_length=120)
    phone: str | None = Field(default=None, min_length=5, max_length=30)
    role: UserRole | None = None
    is_active: bool | None = None


class UserOut(UserBase):
    id: int
    is_active: bool
    model_config = ConfigDict(from_attributes=True)


class ClassroomBase(BaseModel):
    name: str = Field(min_length=2, max_length=80)
    program_level: str = Field(min_length=2, max_length=40)
    age_group: str = Field(min_length=2, max_length=40)
    capacity: int = Field(ge=1, le=100)
    lead_teacher_id: int | None = None


class ClassroomCreate(ClassroomBase):
    pass


class ClassroomUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=80)
    capacity: int | None = Field(default=None, ge=1, le=100)
    lead_teacher_id: int | None = None


class ClassroomOut(ClassroomBase):
    id: int
    lead_teacher_name: str | None = None
    enrolled_count: int = 0
    model_config = ConfigDict(from_attributes=True)


class ChildBase(BaseModel):
    first_name: str = Field(min_length=1, max_length=80)
    last_name: str = Field(min_length=1, max_length=80)
    date_of_birth: date
    gender: str = Field(min_length=1, max_length=20)
    blood_group: str = Field(default="O+", max_length=10)
    allergies: str = Field(default="None", max_length=255)
    medical_notes: str = Field(default="")
    emergency_contact_name: str = Field(min_length=2, max_length=120)
    emergency_contact_phone: str = Field(min_length=5, max_length=30)
    authorized_pickup_persons: str = Field(min_length=2, max_length=255)
    parent_id: int
    classroom_id: int
    status: str = Field(default="ACTIVE", max_length=20)


class ChildCreate(ChildBase):
    pass


class ChildUpdate(BaseModel):
    first_name: str | None = None
    last_name: str | None = None
    blood_group: str | None = None
    allergies: str | None = None
    medical_notes: str | None = None
    emergency_contact_name: str | None = None
    emergency_contact_phone: str | None = None
    authorized_pickup_persons: str | None = None
    classroom_id: int | None = None
    status: str | None = None


class ChildOut(ChildBase):
    id: int
    enrolled_on: date
    parent_name: str = ""
    parent_phone: str = ""
    classroom_name: str = ""
    program_level: str = ""
    model_config = ConfigDict(from_attributes=True)


class AttendanceUpsert(BaseModel):
    child_id: int
    attendance_date: date
    status: AttendanceStatus
    check_in_time: str = ""
    check_out_time: str = ""
    dropped_by: str = ""
    picked_up_by: str = ""


class AttendanceOut(AttendanceUpsert):
    id: int
    child_name: str = ""
    classroom_id: int | None = None
    classroom_name: str = ""
    model_config = ConfigDict(from_attributes=True)


class DailyLogCreate(BaseModel):
    child_id: int
    log_date: date
    mood: str = Field(default="Happy", max_length=30)
    meal_status: MealStatus = "All"
    meal_notes: str = ""
    nap_duration: str = ""
    potty_status: str = ""
    activities_summary: str = ""
    teacher_notes: str = ""


class DailyLogOut(DailyLogCreate):
    id: int
    child_name: str = ""
    classroom_name: str = ""
    allergies: str = "None"
    model_config = ConfigDict(from_attributes=True)


class FeeInvoiceCreate(BaseModel):
    child_id: int
    invoice_type: str = Field(default="CUSTOM", max_length=30)
    billing_month: str = Field(min_length=3, max_length=120)
    admission_fee: Decimal = Field(ge=0, default=Decimal("0.00"))
    books_uniform_fee: Decimal = Field(ge=0, default=Decimal("0.00"))
    activity_fee: Decimal = Field(ge=0, default=Decimal("0.00"))
    tuition_amount: Decimal = Field(ge=0)
    meal_transport_amount: Decimal = Field(ge=0, default=Decimal("0.00"))
    due_date: date
    notes: str = ""


class FeePlanGenerateRequest(BaseModel):
    child_id: int
    joining_date: date
    joining_tuition_mode: Literal["FULL_TERM_1", "HALF_TERM_1"] = "FULL_TERM_1"
    joining_tuition_amount: Decimal | None = Field(default=None, ge=0)
    include_admission_fee: bool = True
    custom_annual_tuition: Decimal | None = Field(default=None, ge=0)


class FeeTierOut(BaseModel):
    tier_name: str
    standards: list[str]
    annual_tuition: float
    term_1_tuition: float
    min_joining_tuition: float
    term_2_tuition: float
    term_3_tuition: float
    admission_fee: float
    books_uniform_fee: float
    activity_fee: float
    total_year_1: float


class FeePaymentUpdate(BaseModel):
    status: InvoiceStatus
    payment_method: str = "UPI"
    paid_date: date | None = None


class FeeInvoiceUpdate(BaseModel):
    billing_month: str | None = Field(default=None, min_length=3, max_length=120)
    admission_fee: Decimal | None = Field(default=None, ge=0)
    books_uniform_fee: Decimal | None = Field(default=None, ge=0)
    activity_fee: Decimal | None = Field(default=None, ge=0)
    tuition_amount: Decimal | None = Field(default=None, ge=0)
    meal_transport_amount: Decimal | None = Field(default=None, ge=0)
    due_date: date | None = None
    status: InvoiceStatus | None = None
    payment_method: str | None = None
    notes: str | None = None


class FeeInvoiceOut(BaseModel):
    id: int
    invoice_number: str
    child_id: int
    child_name: str = ""
    parent_name: str = ""
    classroom_name: str = ""
    program_level: str = ""
    invoice_type: str = "TERM_1"
    billing_month: str
    admission_fee: float = 0.0
    books_uniform_fee: float = 0.0
    activity_fee: float = 0.0
    tuition_amount: float
    meal_transport_amount: float
    total_amount: float
    due_date: date
    status: InvoiceStatus
    paid_date: date | None = None
    payment_method: str = ""
    notes: str = ""
    model_config = ConfigDict(from_attributes=True)


class AnnouncementCreate(BaseModel):
    title: str = Field(min_length=3, max_length=160)
    message: str = Field(min_length=3)
    target_audience: str = Field(default="ALL", max_length=80)
    classroom_id: int | None = None


class AnnouncementOut(AnnouncementCreate):
    id: int
    created_at: datetime
    author_name: str = ""
    model_config = ConfigDict(from_attributes=True)


class LeaveRequestCreate(BaseModel):
    child_id: int
    start_date: date
    end_date: date
    reason: str = Field(min_length=3)


class LeaveStatusUpdate(BaseModel):
    status: LeaveStatus


class LeaveRequestOut(LeaveRequestCreate):
    id: int
    child_name: str = ""
    classroom_name: str = ""
    status: LeaveStatus
    created_at: datetime
    model_config = ConfigDict(from_attributes=True)


class DashboardStats(BaseModel):
    total_students: int
    total_classrooms: int
    present_today: int
    absent_today: int
    late_today: int
    attendance_rate: float
    pending_fees_inr: float
    collected_fees_inr: float
    pending_leave_requests: int
    total_announcements: int
    new_enquiries: int = 0


class AdmissionEnquiryCreate(BaseModel):
    child_name: str = Field(min_length=2, max_length=120)
    date_of_birth: date
    program_level: str = Field(min_length=2, max_length=40)
    parent_name: str = Field(min_length=2, max_length=120)
    parent_phone: str = Field(min_length=5, max_length=30)
    parent_email: str = Field(min_length=3, max_length=180)
    preferred_visit_date: date | None = None
    notes: str = ""


class AdmissionEnquiryUpdate(BaseModel):
    status: EnquiryStatus
    notes: str | None = None


class AdmissionEnquiryConvert(BaseModel):
    classroom_id: int
    emergency_contact_name: str = Field(min_length=2, max_length=120)
    emergency_contact_phone: str = Field(min_length=5, max_length=30)
    authorized_pickup_persons: str = Field(min_length=2, max_length=255)
    allergies: str = "None"
    default_password: str = Field(default="Password123!", min_length=6, max_length=100)


class AdmissionEnquiryOut(AdmissionEnquiryCreate):
    id: int
    status: EnquiryStatus
    created_at: datetime
    model_config = ConfigDict(from_attributes=True)
