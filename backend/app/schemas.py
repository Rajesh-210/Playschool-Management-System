"""Pydantic schemas for request validation and API responses."""

from datetime import date, datetime
from decimal import Decimal
import re
from typing import Literal
from pydantic import BaseModel, ConfigDict, Field, field_validator


PASSWORD_RULE_MESSAGE = (
    "Password must be at least 8 characters and include at least one letter, "
    "one digit (0-9), and one special character (e.g. @, #, $, %, &)."
)


def _validate_strong_password(value: str) -> str:
    if len(value) < 8:
        raise ValueError(PASSWORD_RULE_MESSAGE)
    if not re.search(r"[A-Za-z]", value):
        raise ValueError(PASSWORD_RULE_MESSAGE)
    if not re.search(r"[0-9]", value):
        raise ValueError(PASSWORD_RULE_MESSAGE)
    if not re.search(r"[^A-Za-z0-9\s]", value):
        raise ValueError(PASSWORD_RULE_MESSAGE)
    return value


def _validate_alpha_pickup(value: str) -> str:
    cleaned = " ".join(value.strip().split())
    if not cleaned or not re.fullmatch(r"[A-Za-z ]+", cleaned):
        raise ValueError(
            "Authorized Pickup must contain only alphabetic characters and spaces (e.g. Mother, Father, Brother, Sister)."
        )
    return cleaned


def _validate_ten_digit_phone(value: str) -> str:
    cleaned = value.strip()
    if not re.fullmatch(r"\d{10}", cleaned):
        raise ValueError("Phone number must contain exactly 10 digits (numbers only).")
    return cleaned


def _validate_alpha_name(value: str) -> str:
    cleaned = " ".join(value.strip().split())
    if len(cleaned) < 2 or not re.fullmatch(r"[A-Za-z .]+", cleaned):
        raise ValueError("Contact name must contain alphabetic characters only (no digits or symbols).")
    return cleaned


UserRole = Literal["ADMIN", "TEACHER", "PARENT"]
AttendanceStatus = Literal["PRESENT", "ABSENT", "LATE"]
MealStatus = Literal["All", "Half", "None"]
InvoiceStatus = Literal["PAID", "PENDING", "OVERDUE"]
LeaveStatus = Literal["PENDING", "APPROVED", "REJECTED"]
EnquiryStatus = Literal["NEW", "CONTACTED", "VISITED", "ENROLLED", "CLOSED"]
FeedbackStatus = Literal["OPEN", "IN_REVIEW", "RESOLVED"]
TeacherAttendanceStatus = Literal["PRESENT", "LATE", "HALF_DAY", "ABSENT"]
HolidayCategory = Literal["National", "Festival", "School Event", "Vacation"]
ReminderUrgency = Literal["DUE_SOON", "DUE_TODAY", "OVERDUE"]
AssessmentType = Literal["MARKS", "GRADE_SKILL"]


def _validate_email_address(value: str) -> str:
    cleaned = value.strip().lower()
    if not cleaned or not re.fullmatch(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}", cleaned):
        raise ValueError("Please enter a valid email address.")
    return cleaned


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
    new_password: str = Field(min_length=8, max_length=100)
    confirm_password: str | None = Field(default=None, min_length=8, max_length=100)

    @field_validator("new_password")
    @classmethod
    def check_new_password(cls, value: str) -> str:
        return _validate_strong_password(value)


OtpPurpose = Literal["login", "password_reset"]


class OtpRequestPayload(BaseModel):
    """Request an email OTP for either sign-in or password reset."""

    email: str = Field(min_length=3, max_length=180)
    purpose: OtpPurpose

    @field_validator("email")
    @classmethod
    def check_email(cls, value: str) -> str:
        return _validate_email_address(value)


class OtpRequestResponse(BaseModel):
    """Generic anti-enumeration response after OTP dispatch."""

    message: str
    cooldown_seconds: int
    expires_in_minutes: int


class OtpVerifyLoginPayload(BaseModel):
    """Verify a 6-digit Email OTP to sign in."""

    email: str = Field(min_length=3, max_length=180)
    otp: str = Field(min_length=6, max_length=6)

    @field_validator("email")
    @classmethod
    def check_email(cls, value: str) -> str:
        return _validate_email_address(value)

    @field_validator("otp")
    @classmethod
    def check_otp(cls, value: str) -> str:
        cleaned = value.strip()
        if not re.fullmatch(r"\d{6}", cleaned):
            raise ValueError("Verification code must be a 6-digit number.")
        return cleaned


class ForgotPasswordVerifyOtpPayload(OtpVerifyLoginPayload):
    """Verify a 6-digit Email OTP to receive a single-use password reset token."""


class ForgotPasswordVerifyOtpResponse(BaseModel):
    """Short-lived, single-use server-issued reset verification token response."""

    message: str
    reset_token: str
    expires_in_minutes: int


class ForgotPasswordResetPayload(BaseModel):
    """Complete forgot-password recovery using the server-verified single-use token."""

    email: str = Field(min_length=3, max_length=180)
    reset_token: str = Field(min_length=16, max_length=255)
    new_password: str = Field(min_length=8, max_length=100)
    confirm_password: str = Field(min_length=8, max_length=100)

    @field_validator("email")
    @classmethod
    def check_email(cls, value: str) -> str:
        return _validate_email_address(value)

    @field_validator("new_password")
    @classmethod
    def check_new_password(cls, value: str) -> str:
        return _validate_strong_password(value)


class AuthPolicyPublicOut(BaseModel):
    """Non-sensitive authentication capabilities & timings shown on the Login page."""

    enable_email_otp_login: bool
    enable_otp_password_reset: bool
    otp_expiry_minutes: int
    resend_cooldown_seconds: int
    max_verification_attempts: int


class AuthPolicyAdminOut(AuthPolicyPublicOut):
    """Admin-viewable authentication settings (excludes SMTP credentials)."""

    id: int
    max_resend_requests_per_window: int
    resend_window_minutes: int
    smtp_configured: bool
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class AuthPolicyUpdate(BaseModel):
    """Admin update payload for OTP authentication policy."""

    enable_email_otp_login: bool | None = None
    enable_otp_password_reset: bool | None = None
    otp_expiry_minutes: int | None = Field(default=None, ge=1, le=30)
    resend_cooldown_seconds: int | None = Field(default=None, ge=15, le=600)
    max_verification_attempts: int | None = Field(default=None, ge=1, le=15)
    max_resend_requests_per_window: int | None = Field(default=None, ge=1, le=20)
    resend_window_minutes: int | None = Field(default=None, ge=5, le=120)


class AuthAuditLogOut(BaseModel):
    """Non-sensitive authentication event log entry for Admin security oversight."""

    id: int
    user_id: int | None
    email: str
    event_type: str
    purpose: str
    success: bool
    ip_address: str
    detail: str
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class UserBase(BaseModel):
    full_name: str = Field(min_length=2, max_length=120)
    email: str = Field(min_length=3, max_length=180)
    phone: str = Field(min_length=5, max_length=30)
    role: UserRole


class UserCreate(UserBase):
    password: str = Field(min_length=8, max_length=100)

    @field_validator("password")
    @classmethod
    def check_password(cls, value: str) -> str:
        return _validate_strong_password(value)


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
    @field_validator("emergency_contact_name")
    @classmethod
    def check_contact_name(cls, value: str) -> str:
        return _validate_alpha_name(value)

    @field_validator("emergency_contact_phone")
    @classmethod
    def check_phone(cls, value: str) -> str:
        return _validate_ten_digit_phone(value)

    @field_validator("authorized_pickup_persons")
    @classmethod
    def check_pickup(cls, value: str) -> str:
        return _validate_alpha_pickup(value)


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

    @field_validator("emergency_contact_name")
    @classmethod
    def check_contact_name(cls, value: str | None) -> str | None:
        if value is None:
            return value
        return _validate_alpha_name(value)

    @field_validator("emergency_contact_phone")
    @classmethod
    def check_phone(cls, value: str | None) -> str | None:
        if value is None:
            return value
        return _validate_ten_digit_phone(value)

    @field_validator("authorized_pickup_persons")
    @classmethod
    def check_pickup(cls, value: str | None) -> str | None:
        if value is None:
            return value
        return _validate_alpha_pickup(value)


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
    child_id: int | None = None
    start_date: date
    end_date: date
    reason: str = Field(min_length=3)


class LeaveStatusUpdate(BaseModel):
    status: LeaveStatus


class LeaveRequestOut(LeaveRequestCreate):
    id: int
    user_id: int | None = None
    requester_role: str = "PARENT"
    requester_name: str = ""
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
    open_feedback_count: int = 0
    upcoming_fee_reminders: int = 0
    teachers_present_today: int = 0
    total_teachers: int = 0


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
    default_password: str = Field(default="Password123!", min_length=8, max_length=100)

    @field_validator("default_password")
    @classmethod
    def check_default_password(cls, value: str) -> str:
        return _validate_strong_password(value)


class AdmissionEnquiryOut(AdmissionEnquiryCreate):
    id: int
    status: EnquiryStatus
    created_at: datetime
    model_config = ConfigDict(from_attributes=True)


class FeedbackTeacherOut(BaseModel):
    id: int
    full_name: str
    email: str


class ParentFeedbackCreate(BaseModel):
    child_id: int | None = None
    teacher_id: int | None = None
    category: str = Field(default="Academics", min_length=2, max_length=40)
    subject: str = Field(min_length=3, max_length=160)
    message: str = Field(min_length=5)


class ParentFeedbackUpdate(BaseModel):
    status: FeedbackStatus
    staff_response: str = Field(default="")


class ParentFeedbackOut(BaseModel):
    id: int
    child_id: int | None = None
    child_name: str = ""
    classroom_name: str = ""
    parent_id: int
    parent_name: str = ""
    parent_phone: str = ""
    teacher_id: int | None = None
    teacher_name: str = ""
    category: str
    subject: str
    message: str
    status: FeedbackStatus
    staff_response: str = ""
    responder_name: str = ""
    created_at: datetime
    updated_at: datetime
    model_config = ConfigDict(from_attributes=True)


class TeacherAttendanceUpsert(BaseModel):
    teacher_id: int
    attendance_date: date
    status: TeacherAttendanceStatus
    check_in_time: str = Field(default="", max_length=20)
    check_out_time: str = Field(default="", max_length=20)
    remarks: str = Field(default="", max_length=255)


class TeacherAttendanceOut(BaseModel):
    id: int
    teacher_id: int
    teacher_name: str = ""
    teacher_email: str = ""
    teacher_phone: str = ""
    attendance_date: date
    status: TeacherAttendanceStatus
    check_in_time: str = ""
    check_out_time: str = ""
    remarks: str = ""
    model_config = ConfigDict(from_attributes=True)


class HolidayCreate(BaseModel):
    title: str = Field(min_length=2, max_length=160)
    holiday_date: date
    end_date: date | None = None
    category: HolidayCategory = "Festival"
    description: str = Field(default="")


class HolidayOut(HolidayCreate):
    id: int
    created_at: datetime
    model_config = ConfigDict(from_attributes=True)


class FeeReminderOut(BaseModel):
    invoice_id: int
    invoice_number: str
    child_id: int
    child_name: str
    classroom_name: str = ""
    parent_id: int
    parent_name: str
    parent_email: str
    parent_phone: str = ""
    billing_month: str
    total_amount: float
    due_date: date
    days_until_due: int
    urgency: ReminderUrgency
    message: str
    notified_at: datetime | None = None


class FeeReminderDispatchOut(BaseModel):
    as_of_date: date
    days_before: int
    dispatched_count: int
    email_sent_count: int
    reminders: list[FeeReminderOut]


class AcademicYearCreate(BaseModel):
    name: str = Field(min_length=4, max_length=30)
    start_date: date
    end_date: date
    is_current: bool = False
    is_active: bool = True


class AcademicYearUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=4, max_length=30)
    start_date: date | None = None
    end_date: date | None = None
    is_current: bool | None = None
    is_active: bool | None = None


class AcademicYearOut(AcademicYearCreate):
    id: int
    created_at: datetime
    model_config = ConfigDict(from_attributes=True)


class SubjectCreate(BaseModel):
    academic_year_id: int
    classroom_id: int
    teacher_id: int | None = None
    name: str = Field(min_length=2, max_length=100)
    code: str = Field(default="", max_length=24)
    assessment_type: AssessmentType = "MARKS"
    max_marks: int = Field(default=100, ge=0, le=1000)
    passing_marks: int = Field(default=35, ge=0, le=1000)
    is_active: bool = True


class SubjectUpdate(BaseModel):
    classroom_id: int | None = None
    teacher_id: int | None = None
    clear_teacher: bool = False
    name: str | None = Field(default=None, min_length=2, max_length=100)
    code: str | None = Field(default=None, max_length=24)
    assessment_type: AssessmentType | None = None
    max_marks: int | None = Field(default=None, ge=0, le=1000)
    passing_marks: int | None = Field(default=None, ge=0, le=1000)
    is_active: bool | None = None


class SubjectOut(BaseModel):
    id: int
    academic_year_id: int
    academic_year_name: str = ""
    classroom_id: int
    classroom_name: str = ""
    program_level: str = ""
    teacher_id: int | None = None
    teacher_name: str | None = None
    name: str
    code: str
    assessment_type: AssessmentType
    max_marks: int
    passing_marks: int
    is_active: bool
    created_at: datetime
    model_config = ConfigDict(from_attributes=True)


class SubjectSeedRequest(BaseModel):
    academic_year_id: int
    classroom_id: int | None = None


GradingScope = Literal["PRIMARY", "KINDERGARTEN"]


class ExamPatternCreate(BaseModel):
    academic_year_id: int
    classroom_ids: list[int] = Field(min_length=1)
    name: str = Field(min_length=2, max_length=100)
    assessment_type: AssessmentType | None = None
    default_max_marks: int = Field(default=100, ge=0, le=1000)
    default_passing_marks: int = Field(default=35, ge=0, le=1000)
    weightage_percent: int = Field(default=100, ge=0, le=100)
    start_date: date | None = None
    end_date: date | None = None
    skill_categories: list[str] = Field(default_factory=list)
    is_active: bool = True


class ExamPatternUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=100)
    assessment_type: AssessmentType | None = None
    default_max_marks: int | None = Field(default=None, ge=0, le=1000)
    default_passing_marks: int | None = Field(default=None, ge=0, le=1000)
    weightage_percent: int | None = Field(default=None, ge=0, le=100)
    start_date: date | None = None
    end_date: date | None = None
    skill_categories: list[str] | None = None
    is_active: bool | None = None
    is_timetable_published: bool | None = None


class ExamPatternOut(BaseModel):
    id: int
    academic_year_id: int
    academic_year_name: str = ""
    classroom_id: int
    classroom_name: str = ""
    program_level: str = ""
    name: str
    assessment_type: AssessmentType
    default_max_marks: int
    default_passing_marks: int
    weightage_percent: int
    start_date: date | None = None
    end_date: date | None = None
    skill_categories: list[str] = Field(default_factory=list)
    is_active: bool
    is_timetable_published: bool
    timetable_published_at: datetime | None = None
    is_result_published: bool = False
    result_published_at: datetime | None = None
    scheduled_count: int = 0
    created_at: datetime
    model_config = ConfigDict(from_attributes=True)


class ExamPatternSeedRequest(BaseModel):
    academic_year_id: int
    classroom_id: int | None = None


class TimetablePublishRequest(BaseModel):
    published: bool = True


class AutoScheduleRequest(BaseModel):
    start_date: date
    start_time: str = Field(default="09:30", min_length=4, max_length=10)
    end_time: str = Field(default="11:00", min_length=4, max_length=10)
    room_note: str = Field(default="Classroom", max_length=120)


class GradingRuleCreate(BaseModel):
    academic_year_id: int
    applies_to: GradingScope = "PRIMARY"
    grade_label: str = Field(min_length=1, max_length=40)
    min_percentage: int = Field(default=0, ge=0, le=100)
    max_percentage: int = Field(default=100, ge=0, le=100)
    remarks_hint: str = Field(default="", max_length=160)
    is_passing: bool = True
    sort_order: int = Field(default=1, ge=1, le=50)


class GradingRuleUpdate(BaseModel):
    grade_label: str | None = Field(default=None, min_length=1, max_length=40)
    min_percentage: int | None = Field(default=None, ge=0, le=100)
    max_percentage: int | None = Field(default=None, ge=0, le=100)
    remarks_hint: str | None = Field(default=None, max_length=160)
    is_passing: bool | None = None
    sort_order: int | None = Field(default=None, ge=1, le=50)


class GradingRuleOut(BaseModel):
    id: int
    academic_year_id: int
    applies_to: GradingScope
    grade_label: str
    min_percentage: int
    max_percentage: int
    remarks_hint: str
    is_passing: bool
    sort_order: int
    created_at: datetime
    model_config = ConfigDict(from_attributes=True)


class GradingSeedRequest(BaseModel):
    academic_year_id: int


class ExamScheduleCreate(BaseModel):
    exam_pattern_id: int
    subject_id: int
    teacher_id: int | None = None
    exam_date: date
    start_time: str = Field(default="09:30", min_length=4, max_length=10)
    end_time: str = Field(default="11:00", min_length=4, max_length=10)
    max_marks: int | None = Field(default=None, ge=0, le=1000)
    passing_marks: int | None = Field(default=None, ge=0, le=1000)
    room_note: str = Field(default="", max_length=120)


class ExamScheduleUpdate(BaseModel):
    teacher_id: int | None = None
    clear_teacher: bool = False
    exam_date: date | None = None
    start_time: str | None = Field(default=None, min_length=4, max_length=10)
    end_time: str | None = Field(default=None, min_length=4, max_length=10)
    max_marks: int | None = Field(default=None, ge=0, le=1000)
    passing_marks: int | None = Field(default=None, ge=0, le=1000)
    room_note: str | None = Field(default=None, max_length=120)


class ExamScheduleOut(BaseModel):
    id: int
    academic_year_id: int
    exam_pattern_id: int
    exam_pattern_name: str = ""
    assessment_type: AssessmentType = "MARKS"
    is_timetable_published: bool = False
    classroom_id: int
    classroom_name: str = ""
    program_level: str = ""
    subject_id: int
    subject_name: str = ""
    subject_code: str = ""
    teacher_id: int | None = None
    teacher_name: str | None = None
    exam_date: date
    start_time: str
    end_time: str
    max_marks: int
    passing_marks: int
    room_note: str
    created_at: datetime
    model_config = ConfigDict(from_attributes=True)


MarkAttendanceStatus = Literal["PRESENT", "AB", "NA"]
MarkWorkflowStatus = Literal["DRAFT", "SUBMITTED", "APPROVED", "REJECTED", "PUBLISHED"]
MarkActionMode = Literal["DRAFT", "SUBMIT", "APPROVE"]


class StudentMarkEntryItem(BaseModel):
    child_id: int
    attendance_status: MarkAttendanceStatus = "PRESENT"
    marks_obtained: float | None = None
    skill_grade: str = Field(default="", max_length=40)
    skill_ratings: dict[str, str] = Field(default_factory=dict)
    teacher_remarks: str = Field(default="", max_length=500)


class StudentMarkBulkSaveRequest(BaseModel):
    academic_year_id: int
    exam_pattern_id: int
    subject_id: int
    action: MarkActionMode = "DRAFT"
    entries: list[StudentMarkEntryItem] = Field(min_length=1)


class StudentMarkReviewRequest(BaseModel):
    mark_ids: list[int] = Field(min_length=1)
    decision: Literal["APPROVED", "REJECTED"]
    review_note: str = Field(default="", max_length=400)


class StudentMarkSingleUpdate(BaseModel):
    attendance_status: MarkAttendanceStatus | None = None
    marks_obtained: float | None = None
    skill_grade: str | None = Field(default=None, max_length=40)
    skill_ratings: dict[str, str] | None = None
    teacher_remarks: str | None = Field(default=None, max_length=500)


class StudentMarkOut(BaseModel):
    id: int | None = None
    academic_year_id: int
    exam_pattern_id: int
    exam_pattern_name: str = ""
    classroom_id: int
    classroom_name: str = ""
    program_level: str = ""
    subject_id: int
    subject_name: str = ""
    subject_code: str = ""
    child_id: int
    child_name: str = ""
    admission_no: str = ""
    assessment_type: AssessmentType
    attendance_status: MarkAttendanceStatus = "PRESENT"
    marks_obtained: float | None = None
    max_marks: int = 100
    passing_marks: int = 35
    percentage: float | None = None
    is_passed: bool | None = None
    skill_grade: str = ""
    skill_ratings: dict[str, str] = Field(default_factory=dict)
    computed_grade: str = ""
    teacher_remarks: str = ""
    status: MarkWorkflowStatus = "DRAFT"
    review_note: str = ""
    entered_by: int | None = None
    entered_by_name: str | None = None
    updated_by: int | None = None
    updated_by_name: str | None = None
    reviewed_by: int | None = None
    reviewed_by_name: str | None = None
    submitted_at: datetime | None = None
    reviewed_at: datetime | None = None
    updated_at: datetime | None = None
    model_config = ConfigDict(from_attributes=True)


class MarkSheetOut(BaseModel):
    academic_year_id: int
    exam_pattern_id: int
    exam_pattern_name: str
    classroom_id: int
    classroom_name: str
    program_level: str
    subject_id: int
    subject_name: str
    subject_code: str
    assessment_type: AssessmentType
    max_marks: int
    passing_marks: int
    skill_categories: list[str] = Field(default_factory=list)
    rows: list[StudentMarkOut]


class MarkReviewBatchOut(BaseModel):
    academic_year_id: int
    exam_pattern_id: int
    exam_pattern_name: str
    classroom_id: int
    classroom_name: str
    program_level: str
    subject_id: int
    subject_name: str
    subject_code: str
    assessment_type: AssessmentType
    total_students: int
    entered_count: int
    draft_count: int
    submitted_count: int
    approved_count: int
    rejected_count: int
    published_count: int
    mark_ids: list[int]
    submitted_mark_ids: list[int]
    entered_by_names: list[str]
    last_updated_at: datetime | None = None


class ScorecardSubjectLine(BaseModel):
    subject_id: int
    subject_name: str
    subject_code: str
    assessment_type: AssessmentType
    attendance_status: MarkAttendanceStatus = "PRESENT"
    max_marks: int = 0
    passing_marks: int = 0
    marks_obtained: float | None = None
    percentage: float | None = None
    grade: str = ""
    passed: bool | None = None
    skill_grade: str = ""
    skill_ratings: dict[str, str] = Field(default_factory=dict)
    teacher_remarks: str = ""
    status: MarkWorkflowStatus = "DRAFT"


class StudentScorecardOut(BaseModel):
    school_name: str = "Edu Vedha International Play School"
    school_address: str = "Sama Nagar, Saheb Nagar, Kalan, Vanasthalipuram, Hyderabad-500070, Telangana"
    school_phones: list[str] = Field(default_factory=lambda: ["9666464601", "9666464689"])
    academic_year_id: int
    academic_year_name: str
    exam_pattern_id: int
    exam_pattern_name: str
    assessment_type: AssessmentType
    weightage_percent: int
    classroom_id: int
    classroom_name: str
    program_level: str
    child_id: int
    child_name: str
    admission_no: str
    roll_no: int
    date_of_birth: date
    parent_name: str
    subjects: list[ScorecardSubjectLine]
    total_max_marks: int = 0
    total_marks_obtained: float = 0.0
    overall_percentage: float | None = None
    overall_grade: str = ""
    grade_remarks_hint: str = ""
    result_status: str = "PENDING"  # PASS, NEEDS_IMPROVEMENT, COMPLETED, PENDING
    skill_summary: dict[str, int] = Field(default_factory=dict)
    class_teacher_name: str = ""
    class_teacher_remarks: str = ""
    principal_name: str = "School Principal"
    principal_remarks: str = ""
    is_published: bool = False
    published_at: datetime | None = None


class SubjectPerformanceOut(BaseModel):
    subject_id: int
    subject_name: str
    subject_code: str
    assessment_type: AssessmentType
    entered_count: int
    max_marks: int
    average_marks: float | None = None
    highest_marks: float | None = None
    pass_count: int = 0
    pass_percentage: float | None = None
    grade_distribution: dict[str, int] = Field(default_factory=dict)


class ClassScorecardOverviewOut(BaseModel):
    academic_year_id: int
    academic_year_name: str
    exam_pattern_id: int
    exam_pattern_name: str
    assessment_type: AssessmentType
    classroom_id: int
    classroom_name: str
    program_level: str
    is_result_published: bool
    result_published_at: datetime | None = None
    total_students: int
    evaluated_students: int
    published_students: int
    passed_students: int
    pass_percentage: float | None = None
    class_average_percentage: float | None = None
    highest_percentage: float | None = None
    ready_to_publish: bool = False
    pending_review_count: int = 0
    subject_analytics: list[SubjectPerformanceOut]
    scorecards: list[StudentScorecardOut]


class ResultRemarksUpdateRequest(BaseModel):
    academic_year_id: int
    exam_pattern_id: int
    child_id: int
    class_teacher_remarks: str | None = Field(default=None, max_length=600)
    principal_remarks: str | None = Field(default=None, max_length=600)


class ResultPublishRequest(BaseModel):
    academic_year_id: int
    exam_pattern_id: int
    published: bool = True
    allow_partial: bool = False


class StudentPromoteRequest(BaseModel):
    from_classroom_id: int
    to_classroom_id: int
    child_ids: list[int] = Field(min_length=1)
    target_academic_year_id: int | None = None
    set_target_year_current: bool = False


class StudentPromoteOut(BaseModel):
    promoted_count: int
    from_classroom_id: int
    to_classroom_id: int
    to_program_level: str
    child_ids: list[int]


class AcademicNotificationOut(BaseModel):
    kind: Literal[
        "TIMETABLE_PUBLISHED",
        "RESULTS_PUBLISHED",
        "MARKS_REJECTED",
        "MARKS_SUBMITTED",
        "READY_TO_PUBLISH",
    ]
    title: str
    message: str
    target_sub_tab: Literal["timetable", "marks", "scorecards"]
    academic_year_id: int
    exam_pattern_id: int | None = None
    classroom_id: int | None = None
    program_level: str = ""
    timestamp: datetime | None = None


class ChildExamProgressPoint(BaseModel):
    academic_year_id: int
    academic_year_name: str
    exam_pattern_id: int
    exam_pattern_name: str
    program_level: str
    assessment_type: AssessmentType
    overall_percentage: float | None = None
    overall_grade: str = ""
    result_status: str = ""
    published_at: datetime | None = None


class ParentChildProgressOut(BaseModel):
    child_id: int
    child_name: str
    program_level: str
    classroom_name: str
    published_exams_count: int
    latest_grade: str = ""
    latest_percentage: float | None = None
    latest_result_status: str = ""
    exam_history: list[ChildExamProgressPoint] = Field(default_factory=list)


class TeacherAcademicSummaryOut(BaseModel):
    assigned_subjects_count: int = 0
    assigned_classes_count: int = 0
    draft_marks_count: int = 0
    submitted_marks_count: int = 0
    rejected_marks_count: int = 0
    approved_marks_count: int = 0
    published_marks_count: int = 0


class AcademicPortalSummaryOut(BaseModel):
    current_year_id: int | None = None
    current_year_name: str = ""
    notifications: list[AcademicNotificationOut] = Field(default_factory=list)
    parent_children_progress: list[ParentChildProgressOut] = Field(default_factory=list)
    published_timetables: list[ExamScheduleOut] = Field(default_factory=list)
    teacher_summary: TeacherAcademicSummaryOut | None = None


ActivityVisibility = Literal["ADMIN_ONLY", "PARENTS", "PUBLIC_PROMO"]
ActivityApprovalStatus = Literal["PENDING", "APPROVED", "REJECTED"]
ActivityMediaType = Literal["PHOTO", "VIDEO"]


class ActivityMediaOut(BaseModel):
    id: int
    activity_id: int
    activity_title: str = ""
    category: str = ""
    activity_date: date | None = None
    classroom_id: int | None = None
    classroom_name: str = "School-Wide"
    program_level: str = "All Standards"
    media_type: ActivityMediaType
    title: str
    caption: str
    file_url: str
    thumbnail_url: str = ""
    mime_type: str
    file_size_bytes: int
    promo_config: str = ""
    visibility: ActivityVisibility
    approval_status: ActivityApprovalStatus
    is_featured: bool
    is_published: bool
    is_sample_illustrative: bool
    uploaded_by: int | None = None
    uploaded_by_name: str | None = None
    created_at: datetime
    model_config = ConfigDict(from_attributes=True)


class ActivityMediaUpdate(BaseModel):
    title: str | None = Field(default=None, max_length=140)
    caption: str | None = Field(default=None, max_length=1000)
    promo_config: str | None = Field(default=None, max_length=15000)
    visibility: ActivityVisibility | None = None
    is_featured: bool | None = None
    is_published: bool | None = None


class ActivityCreate(BaseModel):
    title: str = Field(min_length=2, max_length=140)
    category: str = Field(min_length=2, max_length=60)
    description: str = Field(default="", max_length=2000)
    activity_date: date
    classroom_id: int | None = None
    visibility: ActivityVisibility = "PARENTS"
    is_featured: bool = False
    is_published: bool = True
    is_sample_illustrative: bool = False


class ActivityUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=2, max_length=140)
    category: str | None = Field(default=None, min_length=2, max_length=60)
    description: str | None = Field(default=None, max_length=2000)
    activity_date: date | None = None
    classroom_id: int | None = None
    school_wide: bool = False
    visibility: ActivityVisibility | None = None
    is_featured: bool | None = None
    is_published: bool | None = None


class ActivityOut(BaseModel):
    id: int
    title: str
    category: str
    description: str
    activity_date: date
    classroom_id: int | None = None
    classroom_name: str = "School-Wide"
    program_level: str = "All Standards"
    visibility: ActivityVisibility
    approval_status: ActivityApprovalStatus
    is_featured: bool
    is_published: bool
    is_sample_illustrative: bool
    review_note: str = ""
    created_by: int | None = None
    created_by_name: str | None = None
    approved_by: int | None = None
    photo_count: int = 0
    video_count: int = 0
    media_items: list[ActivityMediaOut] = Field(default_factory=list)
    created_at: datetime
    updated_at: datetime
    model_config = ConfigDict(from_attributes=True)


class ActivityApprovalRequest(BaseModel):
    decision: Literal["APPROVED", "REJECTED"]
    review_note: str = Field(default="", max_length=400)
    publish: bool | None = None
    is_featured: bool | None = None


class CategoryCountOut(BaseModel):
    category: str
    count: int


class ActivityDashboardOut(BaseModel):
    total_activities: int
    total_photos: int
    total_videos: int
    real_activities_count: int
    sample_activities_count: int
    featured_count: int
    pending_approval_count: int
    popular_categories: list[CategoryCountOut]
    recent_activities: list[ActivityOut]
    featured_activities: list[ActivityOut]
    categories_catalog: list[str]


PromoAspectRatio = Literal["9:16", "16:9"]
PromoMusicStyle = Literal["marimba", "xylophone", "chimes", "none"]
PromoPalette = Literal["aurora-blue", "sunny-coral", "mint-emerald", "royal-violet"]


class PromoSceneSpec(BaseModel):
    image_url: str = Field(min_length=1, max_length=500)
    caption: str = Field(min_length=2, max_length=160)
    badge: str = Field(min_length=2, max_length=40)
    stickers: list[str] = Field(default_factory=list, max_length=6)


class PromoTemplateOut(BaseModel):
    id: str
    name: str
    category: str
    recommended_channel: str
    recommended_aspect: PromoAspectRatio
    palette: PromoPalette
    music_style: PromoMusicStyle
    headline: str
    subheadline: str
    cta_text: str
    description: str
    scenes: list[PromoSceneSpec]


class PromoStudioSaveRequest(BaseModel):
    title: str = Field(min_length=2, max_length=140)
    template_id: str = Field(min_length=2, max_length=60)
    channel: str = Field(default="Instagram Reels", min_length=2, max_length=60)
    aspect_ratio: PromoAspectRatio = "9:16"
    category: str = Field(default="Fun Learning Activities", min_length=2, max_length=60)
    description: str = Field(default="", max_length=2000)
    headline: str = Field(min_length=2, max_length=140)
    subheadline: str = Field(default="", max_length=220)
    cta_text: str = Field(min_length=2, max_length=180)
    music_style: PromoMusicStyle = "marimba"
    color_palette: PromoPalette = "aurora-blue"
    show_watermark: bool = True
    is_sample_illustrative: bool = True
    visibility: ActivityVisibility = "PUBLIC_PROMO"
    is_featured: bool = False
    publish_immediately: bool = False
    scenes: list[PromoSceneSpec] = Field(min_length=1, max_length=6)


class ParentActivityChildSummary(BaseModel):
    id: int
    first_name: str
    last_name: str
    full_name: str
    classroom_id: int
    classroom_name: str
    program_level: str


class ParentActivityAnnouncementOut(BaseModel):
    id: int
    title: str
    message: str
    target_audience: str
    classroom_id: int | None = None
    author_name: str
    created_at: datetime
    is_activity_related: bool = True


class ParentActivitiesPortalOut(BaseModel):
    children: list[ParentActivityChildSummary]
    selected_child_id: int | None = None
    activities: list[ActivityOut]
    photos: list[ActivityMediaOut]
    videos: list[ActivityMediaOut]
    approved_promos: list[ActivityMediaOut]
    activity_announcements: list[ParentActivityAnnouncementOut]
    categories_catalog: list[str]


class HomepageConfigOut(BaseModel):
    id: int
    school_name: str
    short_name: str
    tagline: str
    logo_url: str
    hero_badge: str
    hero_subtitle: str
    hero_video_title: str
    hero_video_subtitle: str
    about_heading: str
    about_intro: str
    about_vision: str
    about_mission: str
    about_philosophy: str
    learning_environment_summary: str
    admissions_open: bool
    admissions_announcement: str
    address: str
    contact_phones: str
    phones: list[str]
    contact_email: str
    school_timings: str
    map_embed_url: str
    instagram_url: str
    justdial_url: str
    rating_text: str
    updated_at: datetime
    model_config = ConfigDict(from_attributes=True)


class HomepageConfigUpdate(BaseModel):
    school_name: str | None = Field(default=None, min_length=2, max_length=160)
    short_name: str | None = Field(default=None, min_length=2, max_length=80)
    tagline: str | None = Field(default=None, min_length=2, max_length=200)
    hero_badge: str | None = Field(default=None, max_length=120)
    hero_subtitle: str | None = Field(default=None, max_length=800)
    hero_video_title: str | None = Field(default=None, max_length=140)
    hero_video_subtitle: str | None = Field(default=None, max_length=220)
    about_heading: str | None = Field(default=None, max_length=140)
    about_intro: str | None = Field(default=None, max_length=1500)
    about_vision: str | None = Field(default=None, max_length=1000)
    about_mission: str | None = Field(default=None, max_length=1000)
    about_philosophy: str | None = Field(default=None, max_length=1000)
    learning_environment_summary: str | None = Field(default=None, max_length=1000)
    admissions_open: bool | None = None
    admissions_announcement: str | None = Field(default=None, max_length=240)
    address: str | None = Field(default=None, max_length=300)
    contact_phones: str | None = Field(default=None, max_length=120)
    contact_email: str | None = Field(default=None, max_length=120)
    school_timings: str | None = Field(default=None, max_length=140)
    map_embed_url: str | None = Field(default=None, max_length=500)
    instagram_url: str | None = Field(default=None, max_length=300)
    justdial_url: str | None = Field(default=None, max_length=400)
    rating_text: str | None = Field(default=None, max_length=20)


class PublicClassroomCardOut(BaseModel):
    id: int
    name: str
    program_level: str
    age_group: str
    capacity: int


class ParentTestimonialCreate(BaseModel):
    parent_name: str = Field(min_length=2, max_length=120)
    student_class: str = Field(default="", max_length=60)
    quote: str = Field(min_length=8, max_length=800)
    rating: int = Field(default=5, ge=1, le=5)
    is_sample: bool = False
    is_approved: bool = True


class ParentTestimonialUpdate(BaseModel):
    parent_name: str | None = Field(default=None, min_length=2, max_length=120)
    student_class: str | None = Field(default=None, max_length=60)
    quote: str | None = Field(default=None, min_length=8, max_length=800)
    rating: int | None = Field(default=None, ge=1, le=5)
    is_approved: bool | None = None


class ParentTestimonialOut(BaseModel):
    id: int
    parent_name: str
    student_class: str
    quote: str
    rating: int
    is_sample: bool
    is_approved: bool
    created_at: datetime
    model_config = ConfigDict(from_attributes=True)


class PublicHomepageResponse(BaseModel):
    config: HomepageConfigOut
    classes: list[PublicClassroomCardOut]
    testimonials: list[ParentTestimonialOut]


class CreatorSkillItem(BaseModel):
    name: str = Field(min_length=1, max_length=80)
    description: str = Field(default="", max_length=240)


class CreatorSkillGroup(BaseModel):
    category: str = Field(min_length=2, max_length=80)
    skills: list[CreatorSkillItem] = Field(default_factory=list)


class CreatorProfileOut(BaseModel):
    id: int
    is_visible: bool
    full_name: str
    professional_title: str
    main_headline: str
    tagline: str
    sub_tagline: str
    signature_statement: str
    introduction: str
    photo_url: str
    skill_groups: list[CreatorSkillGroup]
    project_title: str
    project_description: str
    project_modules: list[str]
    contact_email: str
    contact_phone: str
    github_url: str
    linkedin_url: str
    updated_at: datetime


class CreatorProfileUpdate(BaseModel):
    is_visible: bool | None = None
    full_name: str | None = Field(default=None, min_length=2, max_length=120)
    professional_title: str | None = Field(default=None, min_length=2, max_length=160)
    main_headline: str | None = Field(default=None, min_length=2, max_length=220)
    tagline: str | None = Field(default=None, max_length=280)
    sub_tagline: str | None = Field(default=None, max_length=240)
    signature_statement: str | None = Field(default=None, max_length=280)
    introduction: str | None = Field(default=None, min_length=10, max_length=4000)
    skill_groups: list[CreatorSkillGroup] | None = None
    project_title: str | None = Field(default=None, max_length=160)
    project_description: str | None = Field(default=None, max_length=2000)
    project_modules: list[str] | None = None
    contact_email: str | None = Field(default=None, max_length=160)
    contact_phone: str | None = Field(default=None, max_length=40)
    github_url: str | None = Field(default=None, max_length=300)
    linkedin_url: str | None = Field(default=None, max_length=300)
