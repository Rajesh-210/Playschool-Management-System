export type UserRole = "ADMIN" | "TEACHER" | "PARENT";

export interface User {
  id: number;
  full_name: string;
  email: string;
  phone: string;
  role: UserRole;
  is_active: boolean;
}

export interface Classroom {
  id: number;
  name: string;
  program_level: string;
  age_group: string;
  capacity: number;
  lead_teacher_id: number | null;
  lead_teacher_name: string | null;
  enrolled_count: number;
}

export interface Child {
  id: number;
  first_name: string;
  last_name: string;
  date_of_birth: string;
  gender: string;
  blood_group: string;
  allergies: string;
  medical_notes: string;
  emergency_contact_name: string;
  emergency_contact_phone: string;
  authorized_pickup_persons: string;
  parent_id: number;
  classroom_id: number;
  status: string;
  enrolled_on: string;
  parent_name: string;
  parent_phone: string;
  classroom_name: string;
  program_level: string;
}

export interface AttendanceRecord {
  id: number;
  child_id: number;
  attendance_date: string;
  status: "PRESENT" | "ABSENT" | "LATE";
  check_in_time: string;
  check_out_time: string;
  dropped_by: string;
  picked_up_by: string;
  child_name: string;
  classroom_id: number | null;
  classroom_name: string;
}

export interface DailyLog {
  id: number;
  child_id: number;
  log_date: string;
  mood: string;
  meal_status: "All" | "Half" | "None";
  meal_notes: string;
  nap_duration: string;
  potty_status: string;
  activities_summary: string;
  teacher_notes: string;
  child_name: string;
  classroom_name: string;
  allergies: string;
}

export interface FeeInvoice {
  id: number;
  invoice_number: string;
  child_id: number;
  child_name: string;
  parent_name: string;
  classroom_name: string;
  program_level: string;
  invoice_type: string;
  billing_month: string;
  admission_fee: number;
  books_uniform_fee: number;
  activity_fee: number;
  tuition_amount: number;
  meal_transport_amount: number;
  total_amount: number;
  due_date: string;
  status: "PAID" | "PENDING" | "OVERDUE";
  paid_date: string | null;
  payment_method: string;
  notes: string;
}

export interface FeeTier {
  tier_name: string;
  standards: string[];
  annual_tuition: number;
  term_1_tuition: number;
  min_joining_tuition: number;
  term_2_tuition: number;
  term_3_tuition: number;
  admission_fee: number;
  books_uniform_fee: number;
  activity_fee: number;
  total_year_1: number;
}

export interface Announcement {
  id: number;
  title: string;
  message: string;
  target_audience: string;
  classroom_id: number | null;
  created_at: string;
  author_name: string;
}

export interface LeaveRequest {
  id: number;
  child_id: number | null;
  user_id?: number | null;
  requester_role?: string;
  requester_name?: string;
  start_date: string;
  end_date: string;
  reason: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
  created_at: string;
  child_name: string;
  classroom_name: string;
}

export interface DashboardStats {
  total_students: number;
  total_classrooms: number;
  present_today: number;
  absent_today: number;
  late_today: number;
  attendance_rate: number;
  pending_fees_inr: number;
  collected_fees_inr: number;
  pending_leave_requests: number;
  total_announcements: number;
  new_enquiries: number;
  open_feedback_count?: number;
  upcoming_fee_reminders?: number;
  teachers_present_today?: number;
  total_teachers?: number;
}

export type EnquiryStatus = "NEW" | "CONTACTED" | "VISITED" | "ENROLLED" | "CLOSED";

export interface AdmissionEnquiry {
  id: number;
  child_name: string;
  date_of_birth: string;
  program_level: string;
  parent_name: string;
  parent_phone: string;
  parent_email: string;
  preferred_visit_date: string | null;
  notes: string;
  status: EnquiryStatus;
  created_at: string;
}

export type FeedbackStatus = "OPEN" | "IN_REVIEW" | "RESOLVED";

export interface FeedbackTeacher {
  id: number;
  full_name: string;
  email: string;
}

export interface ParentFeedback {
  id: number;
  child_id: number | null;
  child_name: string;
  classroom_name: string;
  parent_id: number;
  parent_name: string;
  parent_phone: string;
  teacher_id?: number | null;
  teacher_name?: string;
  category: string;
  subject: string;
  message: string;
  status: FeedbackStatus;
  staff_response: string;
  responder_name: string;
  created_at: string;
  updated_at: string;
}

export type TeacherAttendanceStatus = "PRESENT" | "LATE" | "HALF_DAY" | "ABSENT";

export interface TeacherAttendanceRecord {
  id: number;
  teacher_id: number;
  teacher_name: string;
  teacher_email: string;
  teacher_phone: string;
  attendance_date: string;
  status: TeacherAttendanceStatus;
  check_in_time: string;
  check_out_time: string;
  remarks: string;
}

export type HolidayCategory = "National" | "Festival" | "School Event" | "Vacation";

export interface Holiday {
  id: number;
  title: string;
  holiday_date: string;
  end_date: string | null;
  category: HolidayCategory;
  description: string;
  created_at: string;
}

export type ReminderUrgency = "DUE_SOON" | "DUE_TODAY" | "OVERDUE";

export interface FeeReminder {
  invoice_id: number;
  invoice_number: string;
  child_id: number;
  child_name: string;
  classroom_name: string;
  parent_id: number;
  parent_name: string;
  parent_email: string;
  parent_phone: string;
  billing_month: string;
  total_amount: number;
  due_date: string;
  days_until_due: number;
  urgency: ReminderUrgency;
  message: string;
  notified_at: string | null;
}

export interface FeeReminderDispatchResult {
  as_of_date: string;
  days_before: number;
  dispatched_count: number;
  email_sent_count: number;
  reminders: FeeReminder[];
}

export type AssessmentType = "MARKS" | "GRADE_SKILL";

export interface AcademicYear {
  id: number;
  name: string;
  start_date: string;
  end_date: string;
  is_current: boolean;
  is_active: boolean;
  created_at: string;
}

export interface Subject {
  id: number;
  academic_year_id: number;
  academic_year_name: string;
  classroom_id: number;
  classroom_name: string;
  program_level: string;
  teacher_id: number | null;
  teacher_name: string | null;
  name: string;
  code: string;
  assessment_type: AssessmentType;
  max_marks: number;
  passing_marks: number;
  is_active: boolean;
  created_at: string;
}

export type GradingScope = "PRIMARY" | "KINDERGARTEN";

export interface ExamPattern {
  id: number;
  academic_year_id: number;
  academic_year_name: string;
  classroom_id: number;
  classroom_name: string;
  program_level: string;
  name: string;
  assessment_type: AssessmentType;
  default_max_marks: number;
  default_passing_marks: number;
  weightage_percent: number;
  start_date: string | null;
  end_date: string | null;
  skill_categories: string[];
  is_active: boolean;
  is_timetable_published: boolean;
  timetable_published_at: string | null;
  is_result_published?: boolean;
  result_published_at?: string | null;
  scheduled_count: number;
  created_at: string;
}

export interface GradingRule {
  id: number;
  academic_year_id: number;
  applies_to: GradingScope;
  grade_label: string;
  min_percentage: number;
  max_percentage: number;
  remarks_hint: string;
  is_passing: boolean;
  sort_order: number;
  created_at: string;
}

export interface ExamSchedule {
  id: number;
  academic_year_id: number;
  exam_pattern_id: number;
  exam_pattern_name: string;
  assessment_type: AssessmentType;
  is_timetable_published: boolean;
  classroom_id: number;
  classroom_name: string;
  program_level: string;
  subject_id: number;
  subject_name: string;
  subject_code: string;
  teacher_id: number | null;
  teacher_name: string | null;
  exam_date: string;
  start_time: string;
  end_time: string;
  max_marks: number;
  passing_marks: number;
  room_note: string;
  created_at: string;
}

export type MarkAttendanceStatus = "PRESENT" | "AB" | "NA";
export type MarkWorkflowStatus = "DRAFT" | "SUBMITTED" | "APPROVED" | "REJECTED" | "PUBLISHED";

export interface StudentMarkEntry {
  id: number | null;
  academic_year_id: number;
  exam_pattern_id: number;
  exam_pattern_name: string;
  classroom_id: number;
  classroom_name: string;
  program_level: string;
  subject_id: number;
  subject_name: string;
  subject_code: string;
  child_id: number;
  child_name: string;
  admission_no: string;
  assessment_type: AssessmentType;
  attendance_status: MarkAttendanceStatus;
  marks_obtained: number | null;
  max_marks: number;
  passing_marks: number;
  percentage: number | null;
  is_passed: boolean | null;
  skill_grade: string;
  skill_ratings: Record<string, string>;
  computed_grade: string;
  teacher_remarks: string;
  status: MarkWorkflowStatus;
  review_note: string;
  entered_by: number | null;
  entered_by_name: string | null;
  updated_by: number | null;
  updated_by_name: string | null;
  reviewed_by: number | null;
  reviewed_by_name: string | null;
  submitted_at: string | null;
  reviewed_at: string | null;
  updated_at: string | null;
}

export interface MarkSheet {
  academic_year_id: number;
  exam_pattern_id: number;
  exam_pattern_name: string;
  classroom_id: number;
  classroom_name: string;
  program_level: string;
  subject_id: number;
  subject_name: string;
  subject_code: string;
  assessment_type: AssessmentType;
  max_marks: number;
  passing_marks: number;
  skill_categories: string[];
  rows: StudentMarkEntry[];
}

export interface MarkReviewBatch {
  academic_year_id: number;
  exam_pattern_id: number;
  exam_pattern_name: string;
  classroom_id: number;
  classroom_name: string;
  program_level: string;
  subject_id: number;
  subject_name: string;
  subject_code: string;
  assessment_type: AssessmentType;
  total_students: number;
  entered_count: number;
  draft_count: number;
  submitted_count: number;
  approved_count: number;
  rejected_count: number;
  published_count: number;
  mark_ids: number[];
  submitted_mark_ids: number[];
  entered_by_names: string[];
  last_updated_at: string | null;
}

export interface ScorecardSubjectLine {
  subject_id: number;
  subject_name: string;
  subject_code: string;
  assessment_type: AssessmentType;
  attendance_status: MarkAttendanceStatus;
  max_marks: number;
  passing_marks: number;
  marks_obtained: number | null;
  percentage: number | null;
  grade: string;
  passed: boolean | null;
  skill_grade: string;
  skill_ratings: Record<string, string>;
  teacher_remarks: string;
  status: MarkWorkflowStatus;
}

export interface StudentScorecard {
  school_name: string;
  school_address: string;
  school_phones: string[];
  academic_year_id: number;
  academic_year_name: string;
  exam_pattern_id: number;
  exam_pattern_name: string;
  assessment_type: AssessmentType;
  weightage_percent: number;
  classroom_id: number;
  classroom_name: string;
  program_level: string;
  child_id: number;
  child_name: string;
  admission_no: string;
  roll_no: number;
  date_of_birth: string;
  parent_name: string;
  subjects: ScorecardSubjectLine[];
  total_max_marks: number;
  total_marks_obtained: number;
  overall_percentage: number | null;
  overall_grade: string;
  grade_remarks_hint: string;
  result_status: string;
  skill_summary: Record<string, number>;
  class_teacher_name: string;
  class_teacher_remarks: string;
  principal_name: string;
  principal_remarks: string;
  is_published: boolean;
  published_at: string | null;
}

export interface SubjectPerformance {
  subject_id: number;
  subject_name: string;
  subject_code: string;
  assessment_type: AssessmentType;
  entered_count: number;
  max_marks: number;
  average_marks: number | null;
  highest_marks: number | null;
  pass_count: number;
  pass_percentage: number | null;
  grade_distribution: Record<string, number>;
}

export interface ClassScorecardOverview {
  academic_year_id: number;
  academic_year_name: string;
  exam_pattern_id: number;
  exam_pattern_name: string;
  assessment_type: AssessmentType;
  classroom_id: number;
  classroom_name: string;
  program_level: string;
  is_result_published: boolean;
  result_published_at: string | null;
  total_students: number;
  evaluated_students: number;
  published_students: number;
  passed_students: number;
  pass_percentage: number | null;
  class_average_percentage: number | null;
  highest_percentage: number | null;
  ready_to_publish: boolean;
  pending_review_count: number;
  subject_analytics: SubjectPerformance[];
  scorecards: StudentScorecard[];
}

export type AcademicSubTab =
  | "subjects"
  | "patterns"
  | "grading"
  | "timetable"
  | "marks"
  | "scorecards";

export interface AcademicNotification {
  kind:
    | "TIMETABLE_PUBLISHED"
    | "RESULTS_PUBLISHED"
    | "MARKS_REJECTED"
    | "MARKS_SUBMITTED"
    | "READY_TO_PUBLISH";
  title: string;
  message: string;
  target_sub_tab: "timetable" | "marks" | "scorecards";
  academic_year_id: number;
  exam_pattern_id: number | null;
  classroom_id: number | null;
  program_level: string;
  timestamp: string | null;
}

export interface ChildExamProgressPoint {
  academic_year_id: number;
  academic_year_name: string;
  exam_pattern_id: number;
  exam_pattern_name: string;
  program_level: string;
  assessment_type: AssessmentType;
  overall_percentage: number | null;
  overall_grade: string;
  result_status: string;
  published_at: string | null;
}

export interface ParentChildProgress {
  child_id: number;
  child_name: string;
  program_level: string;
  classroom_name: string;
  published_exams_count: number;
  latest_grade: string;
  latest_percentage: number | null;
  latest_result_status: string;
  exam_history: ChildExamProgressPoint[];
}

export interface TeacherAcademicSummary {
  assigned_subjects_count: number;
  assigned_classes_count: number;
  draft_marks_count: number;
  submitted_marks_count: number;
  rejected_marks_count: number;
  approved_marks_count: number;
  published_marks_count: number;
}

export interface AcademicPortalSummary {
  current_year_id: number | null;
  current_year_name: string;
  notifications: AcademicNotification[];
  parent_children_progress: ParentChildProgress[];
  published_timetables: ExamSchedule[];
  teacher_summary: TeacherAcademicSummary | null;
}

export interface StudentPromoteResult {
  promoted_count: number;
  from_classroom_id: number;
  to_classroom_id: number;
  to_program_level: string;
  child_ids: number[];
}

export type ActivityVisibility = "ADMIN_ONLY" | "PARENTS" | "PUBLIC_PROMO";
export type ActivityApprovalStatus = "PENDING" | "APPROVED" | "REJECTED";
export type ActivityMediaType = "PHOTO" | "VIDEO";
export type ActivitiesSubTab = "dashboard" | "photos" | "videos" | "promo" | "manage";
export type PromoAspectRatio = "9:16" | "16:9";
export type PromoMusicStyle = "marimba" | "xylophone" | "chimes" | "none";
export type PromoPalette = "aurora-blue" | "sunny-coral" | "mint-emerald" | "royal-violet";

export interface PromoSceneSpec {
  image_url: string;
  caption: string;
  badge: string;
  stickers: string[];
}

export interface PromoTemplateItem {
  id: string;
  name: string;
  category: string;
  recommended_channel: string;
  recommended_aspect: PromoAspectRatio;
  palette: PromoPalette;
  music_style: PromoMusicStyle;
  headline: string;
  subheadline: string;
  cta_text: string;
  description: string;
  scenes: PromoSceneSpec[];
}

export interface PromoStudioConfig {
  template_id: string;
  channel: string;
  aspect_ratio: PromoAspectRatio;
  headline: string;
  subheadline: string;
  cta_text: string;
  music_style: PromoMusicStyle;
  color_palette: PromoPalette;
  show_watermark: boolean;
  scenes: PromoSceneSpec[];
}

export interface SchoolProfileInfo {
  name: string;
  short_name?: string;
  logo_url?: string;
  tagline: string;
  address: string;
  phones: string[];
  instagram_url: string;
  justdial_url: string;
  rating: string;
}

export interface ActivityMediaItem {
  id: number;
  activity_id: number;
  activity_title: string;
  category: string;
  activity_date: string | null;
  classroom_id: number | null;
  classroom_name: string;
  program_level: string;
  media_type: ActivityMediaType;
  title: string;
  caption: string;
  file_url: string;
  thumbnail_url: string;
  mime_type: string;
  file_size_bytes: number;
  promo_config?: string;
  visibility: ActivityVisibility;
  approval_status: ActivityApprovalStatus;
  is_featured: boolean;
  is_published: boolean;
  is_sample_illustrative: boolean;
  uploaded_by: number | null;
  uploaded_by_name: string | null;
  created_at: string;
}

export interface SchoolActivityItem {
  id: number;
  title: string;
  category: string;
  description: string;
  activity_date: string;
  classroom_id: number | null;
  classroom_name: string;
  program_level: string;
  visibility: ActivityVisibility;
  approval_status: ActivityApprovalStatus;
  is_featured: boolean;
  is_published: boolean;
  is_sample_illustrative: boolean;
  review_note: string;
  created_by: number | null;
  created_by_name: string | null;
  approved_by: number | null;
  photo_count: number;
  video_count: number;
  media_items: ActivityMediaItem[];
  created_at: string;
  updated_at: string;
}

export interface ActivityDashboardStats {
  total_activities: number;
  total_photos: number;
  total_videos: number;
  real_activities_count: number;
  sample_activities_count: number;
  featured_count: number;
  pending_approval_count: number;
  popular_categories: { category: string; count: number }[];
  recent_activities: SchoolActivityItem[];
  featured_activities: SchoolActivityItem[];
  categories_catalog: string[];
}

export interface ParentActivityChildSummary {
  id: number;
  first_name: string;
  last_name: string;
  full_name: string;
  classroom_id: number;
  classroom_name: string;
  program_level: string;
}

export interface ParentActivityAnnouncementItem {
  id: number;
  title: string;
  message: string;
  target_audience: string;
  classroom_id: number | null;
  author_name: string;
  created_at: string;
  is_activity_related: boolean;
}

export interface ParentActivitiesPortalResponse {
  children: ParentActivityChildSummary[];
  selected_child_id: number | null;
  activities: SchoolActivityItem[];
  photos: ActivityMediaItem[];
  videos: ActivityMediaItem[];
  approved_promos: ActivityMediaItem[];
  activity_announcements: ParentActivityAnnouncementItem[];
  categories_catalog: string[];
}

export interface HomepageConfigItem {
  id: number;
  school_name: string;
  short_name: string;
  tagline: string;
  logo_url: string;
  hero_badge: string;
  hero_subtitle: string;
  hero_video_title: string;
  hero_video_subtitle: string;
  about_heading: string;
  about_intro: string;
  about_vision: string;
  about_mission: string;
  about_philosophy: string;
  learning_environment_summary: string;
  admissions_open: boolean;
  admissions_announcement: string;
  address: string;
  contact_phones: string;
  phones: string[];
  contact_email: string;
  school_timings: string;
  map_embed_url: string;
  instagram_url: string;
  justdial_url: string;
  rating_text: string;
  updated_at: string;
}

export interface PublicClassroomCard {
  id: number;
  name: string;
  program_level: string;
  age_group: string;
  capacity: number;
}

export interface ParentTestimonialItem {
  id: number;
  parent_name: string;
  student_class: string;
  quote: string;
  rating: number;
  is_sample: boolean;
  is_approved: boolean;
  created_at: string;
}

export interface PublicHomepageResponse {
  config: HomepageConfigItem;
  classes: PublicClassroomCard[];
  testimonials: ParentTestimonialItem[];
}

export interface CreatorSkillItem {
  name: string;
  description: string;
}

export interface CreatorSkillGroup {
  category: string;
  skills: CreatorSkillItem[];
}

export interface CreatorProfileItem {
  id: number;
  is_visible: boolean;
  full_name: string;
  professional_title: string;
  main_headline: string;
  tagline: string;
  sub_tagline: string;
  signature_statement: string;
  introduction: string;
  photo_url: string;
  skill_groups: CreatorSkillGroup[];
  project_title: string;
  project_description: string;
  project_modules: string[];
  contact_email: string;
  contact_phone: string;
  github_url: string;
  linkedin_url: string;
  updated_at: string;
}

export interface AuthPolicyPublic {
  enable_email_otp_login: boolean;
  enable_otp_password_reset: boolean;
  otp_expiry_minutes: number;
  resend_cooldown_seconds: number;
  max_verification_attempts: number;
}

export interface AuthPolicyAdmin extends AuthPolicyPublic {
  id: number;
  max_resend_requests_per_window: number;
  resend_window_minutes: number;
  smtp_configured: boolean;
  updated_at: string;
}

export interface AuthAuditLogItem {
  id: number;
  user_id: number | null;
  email: string;
  event_type: string;
  purpose: string;
  success: boolean;
  ip_address: string;
  detail: string;
  created_at: string;
}
