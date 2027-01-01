export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.15"
  }
  public: {
    Tables: {
      ai_credit_caps: {
        Row: {
          monthly_cap: number
          owner_id: string
          teacher_id: string
        }
        ComputedFields: never
        Insert: {
          monthly_cap: number
          owner_id: string
          teacher_id: string
        }
        Update: {
          monthly_cap?: number
          owner_id?: string
          teacher_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_credit_caps_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_credit_caps_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_detection_scans: {
        Row: {
          flagged: NonNullable<Json>
          model: string | null
          risk: string | null
          scanned_at: string
          scanned_by: string
          score: number | null
          signals: NonNullable<Json>
          status: string
          submission_id: string
          word_count: number
        }
        ComputedFields: never
        Insert: {
          flagged?: NonNullable<Json>
          model?: string | null
          risk?: string | null
          scanned_at?: string
          scanned_by: string
          score?: number | null
          signals?: NonNullable<Json>
          status?: string
          submission_id: string
          word_count?: number
        }
        Update: {
          flagged?: NonNullable<Json>
          model?: string | null
          risk?: string | null
          scanned_at?: string
          scanned_by?: string
          score?: number | null
          signals?: NonNullable<Json>
          status?: string
          submission_id?: string
          word_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "ai_detection_scans_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: true
            referencedRelation: "submissions"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_usage_ledger: {
        Row: {
          acting_user_id: string | null
          action: string | null
          class_id: string | null
          created_at: string
          id: string
          input_tokens: number | null
          model: string | null
          output_tokens: number | null
          period_start: string
          provider: string | null
          requested_questions: number
          settled_at: string | null
          status: string
          successful_questions: number
          unit_cost: number | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          acting_user_id?: string | null
          action?: string | null
          class_id?: string | null
          created_at?: string
          id?: string
          input_tokens?: number | null
          model?: string | null
          output_tokens?: number | null
          period_start: string
          provider?: string | null
          requested_questions: number
          settled_at?: string | null
          status: string
          successful_questions?: number
          unit_cost?: number | null
          user_id: string
        }
        Update: {
          acting_user_id?: string | null
          action?: string | null
          class_id?: string | null
          created_at?: string
          id?: string
          input_tokens?: number | null
          model?: string | null
          output_tokens?: number | null
          period_start?: string
          provider?: string | null
          requested_questions?: number
          settled_at?: string | null
          status?: string
          successful_questions?: number
          unit_cost?: number | null
          user_id?: string
        }
        Relationships: []
      }
      ai_usage_periods: {
        Row: {
          allowance: number | null
          period_start: string
          reserved_questions: number
          rollover: number
          updated_at: string
          used_questions: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          allowance?: number | null
          period_start: string
          reserved_questions?: number
          rollover?: number
          updated_at?: string
          used_questions?: number
          user_id: string
        }
        Update: {
          allowance?: number | null
          period_start?: string
          reserved_questions?: number
          rollover?: number
          updated_at?: string
          used_questions?: number
          user_id?: string
        }
        Relationships: []
      }
      annotations: {
        Row: {
          author_id: string
          created_at: string
          data: NonNullable<Json>
          id: string
          submission_file_id: string | null
          submission_id: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          created_at?: string
          data?: NonNullable<Json>
          id?: string
          submission_file_id?: string | null
          submission_id: string
        }
        Update: {
          author_id?: string
          created_at?: string
          data?: NonNullable<Json>
          id?: string
          submission_file_id?: string | null
          submission_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "annotations_author_profile_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "annotations_submission_file_id_fkey"
            columns: ["submission_file_id"]
            isOneToOne: false
            referencedRelation: "submission_files"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "annotations_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "submissions"
            referencedColumns: ["id"]
          },
        ]
      }
      announcement_attachments: {
        Row: {
          announcement_id: string
          created_at: string
          file_name: string
          id: string
          mime_type: string | null
          size_bytes: number | null
          storage_path: string
        }
        ComputedFields: never
        Insert: {
          announcement_id: string
          created_at?: string
          file_name: string
          id?: string
          mime_type?: string | null
          size_bytes?: number | null
          storage_path: string
        }
        Update: {
          announcement_id?: string
          created_at?: string
          file_name?: string
          id?: string
          mime_type?: string | null
          size_bytes?: number | null
          storage_path?: string
        }
        Relationships: [
          {
            foreignKeyName: "announcement_attachments_announcement_id_fkey"
            columns: ["announcement_id"]
            isOneToOne: false
            referencedRelation: "announcements"
            referencedColumns: ["id"]
          },
        ]
      }
      announcements: {
        Row: {
          audience: string
          author_id: string
          body: string | null
          class_id: string | null
          created_at: string
          id: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          audience?: string
          author_id: string
          body?: string | null
          class_id?: string | null
          created_at?: string
          id?: string
          title: string
          updated_at?: string
        }
        Update: {
          audience?: string
          author_id?: string
          body?: string | null
          class_id?: string | null
          created_at?: string
          id?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "announcements_author_profile_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "announcements_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
        ]
      }
      assignment_attachments: {
        Row: {
          assignment_id: string
          created_at: string
          file_name: string
          id: string
          mime_type: string | null
          size_bytes: number | null
          storage_path: string
        }
        ComputedFields: never
        Insert: {
          assignment_id: string
          created_at?: string
          file_name: string
          id?: string
          mime_type?: string | null
          size_bytes?: number | null
          storage_path: string
        }
        Update: {
          assignment_id?: string
          created_at?: string
          file_name?: string
          id?: string
          mime_type?: string | null
          size_bytes?: number | null
          storage_path?: string
        }
        Relationships: [
          {
            foreignKeyName: "assignment_attachments_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "assignments"
            referencedColumns: ["id"]
          },
        ]
      }
      assignments: {
        Row: {
          allow_autocorrect: boolean
          allow_images: boolean
          allow_links: boolean
          allow_voice_typing: boolean
          archived: boolean
          class_id: string
          created_at: string
          description: string | null
          due_date: string | null
          id: string
          instructions: string | null
          is_group: boolean
          max_marks: number
          priority: string
          published: boolean
          reference_links: NonNullable<Json>
          rubric: Json | null
          rubric_id: string | null
          subject: string | null
          submission_type: Database["public"]["Enums"]["submission_type"]
          teacher_id: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          allow_autocorrect?: boolean
          allow_images?: boolean
          allow_links?: boolean
          allow_voice_typing?: boolean
          archived?: boolean
          class_id: string
          created_at?: string
          description?: string | null
          due_date?: string | null
          id?: string
          instructions?: string | null
          is_group?: boolean
          max_marks?: number
          priority?: string
          published?: boolean
          reference_links?: NonNullable<Json>
          rubric?: Json | null
          rubric_id?: string | null
          subject?: string | null
          submission_type?: Database["public"]["Enums"]["submission_type"]
          teacher_id: string
          title: string
          updated_at?: string
        }
        Update: {
          allow_autocorrect?: boolean
          allow_images?: boolean
          allow_links?: boolean
          allow_voice_typing?: boolean
          archived?: boolean
          class_id?: string
          created_at?: string
          description?: string | null
          due_date?: string | null
          id?: string
          instructions?: string | null
          is_group?: boolean
          max_marks?: number
          priority?: string
          published?: boolean
          reference_links?: NonNullable<Json>
          rubric?: Json | null
          rubric_id?: string | null
          subject?: string | null
          submission_type?: Database["public"]["Enums"]["submission_type"]
          teacher_id?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "assignments_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assignments_rubric_id_fkey"
            columns: ["rubric_id"]
            isOneToOne: false
            referencedRelation: "rubrics"
            referencedColumns: ["id"]
          },
        ]
      }
      attendance_records: {
        Row: {
          attendance_date: string
          class_id: string
          created_at: string
          id: string
          marked_by: string
          note: string | null
          status: string
          student_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attendance_date: string
          class_id: string
          created_at?: string
          id?: string
          marked_by: string
          note?: string | null
          status: string
          student_id: string
          updated_at?: string
        }
        Update: {
          attendance_date?: string
          class_id?: string
          created_at?: string
          id?: string
          marked_by?: string
          note?: string | null
          status?: string
          student_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "attendance_records_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
        ]
      }
      badges: {
        Row: {
          code: string
          created_at: string
          created_by: string | null
          description: string | null
          icon: string
          id: string
          is_custom: boolean
          name: string
          points: number
          tone: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          icon?: string
          id?: string
          is_custom?: boolean
          name: string
          points?: number
          tone?: string
        }
        Update: {
          code?: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          icon?: string
          id?: string
          is_custom?: boolean
          name?: string
          points?: number
          tone?: string
        }
        Relationships: [
          {
            foreignKeyName: "badges_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      billing_plans: {
        Row: {
          active: boolean
          annual_price_inr: number | null
          code: string
          created_at: string
          features: NonNullable<Json>
          id: string
          limits: NonNullable<Json>
          monthly_price_inr: number
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          annual_price_inr?: number | null
          code: string
          created_at?: string
          features?: NonNullable<Json>
          id?: string
          limits?: NonNullable<Json>
          monthly_price_inr?: number
          name: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          annual_price_inr?: number | null
          code?: string
          created_at?: string
          features?: NonNullable<Json>
          id?: string
          limits?: NonNullable<Json>
          monthly_price_inr?: number
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      calendar_events: {
        Row: {
          all_day: boolean
          class_id: string | null
          created_at: string
          description: string | null
          ends_at: string | null
          event_type: string
          id: string
          owner_id: string
          starts_at: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          all_day?: boolean
          class_id?: string | null
          created_at?: string
          description?: string | null
          ends_at?: string | null
          event_type?: string
          id?: string
          owner_id: string
          starts_at: string
          title: string
          updated_at?: string
        }
        Update: {
          all_day?: boolean
          class_id?: string | null
          created_at?: string
          description?: string | null
          ends_at?: string | null
          event_type?: string
          id?: string
          owner_id?: string
          starts_at?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "calendar_events_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
        ]
      }
      class_co_teacher_codes: {
        Row: {
          class_id: string
          code: string
          created_at: string
        }
        ComputedFields: never
        Insert: {
          class_id: string
          code: string
          created_at?: string
        }
        Update: {
          class_id?: string
          code?: string
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "class_co_teacher_codes_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: true
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
        ]
      }
      class_co_teacher_requests: {
        Row: {
          class_id: string
          created_at: string
          decided_at: string | null
          full_name: string | null
          id: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          class_id: string
          created_at?: string
          decided_at?: string | null
          full_name?: string | null
          id?: string
          status?: string
          user_id: string
        }
        Update: {
          class_id?: string
          created_at?: string
          decided_at?: string | null
          full_name?: string | null
          id?: string
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "class_co_teacher_requests_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
        ]
      }
      class_discussions: {
        Row: {
          author_id: string
          body: string
          class_id: string
          created_at: string
          id: string
          parent_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          body: string
          class_id: string
          created_at?: string
          id?: string
          parent_id?: string | null
          updated_at?: string
        }
        Update: {
          author_id?: string
          body?: string
          class_id?: string
          created_at?: string
          id?: string
          parent_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "class_discussions_author_profile_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "class_discussions_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "class_discussions_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "class_discussions"
            referencedColumns: ["id"]
          },
        ]
      }
      class_join_attempts: {
        Row: {
          attempted_at: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          attempted_at?: string
          id?: string
          user_id: string
        }
        Update: {
          attempted_at?: string
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      class_members: {
        Row: {
          class_id: string
          er_no: string | null
          full_name: string | null
          id: string
          joined_at: string
          member_role: string
          roll_no: string | null
          sr_no: string | null
          student_id: string
        }
        ComputedFields: never
        Insert: {
          class_id: string
          er_no?: string | null
          full_name?: string | null
          id?: string
          joined_at?: string
          member_role?: string
          roll_no?: string | null
          sr_no?: string | null
          student_id: string
        }
        Update: {
          class_id?: string
          er_no?: string | null
          full_name?: string | null
          id?: string
          joined_at?: string
          member_role?: string
          roll_no?: string | null
          sr_no?: string | null
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "class_members_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "class_members_student_profile_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      class_resources: {
        Row: {
          class_id: string
          created_at: string
          file_name: string
          id: string
          mime_type: string | null
          size_bytes: number | null
          storage_path: string
          uploader_id: string
        }
        ComputedFields: never
        Insert: {
          class_id: string
          created_at?: string
          file_name: string
          id?: string
          mime_type?: string | null
          size_bytes?: number | null
          storage_path: string
          uploader_id: string
        }
        Update: {
          class_id?: string
          created_at?: string
          file_name?: string
          id?: string
          mime_type?: string | null
          size_bytes?: number | null
          storage_path?: string
          uploader_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "class_resources_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
        ]
      }
      classes: {
        Row: {
          archived: boolean
          banner_url: string | null
          created_at: string
          department_id: string | null
          description: string | null
          id: string
          institution_id: string | null
          join_code: string
          name: string
          section: string | null
          subject: string | null
          teacher_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          archived?: boolean
          banner_url?: string | null
          created_at?: string
          department_id?: string | null
          description?: string | null
          id?: string
          institution_id?: string | null
          join_code: string
          name: string
          section?: string | null
          subject?: string | null
          teacher_id: string
          updated_at?: string
        }
        Update: {
          archived?: boolean
          banner_url?: string | null
          created_at?: string
          department_id?: string | null
          description?: string | null
          id?: string
          institution_id?: string | null
          join_code?: string
          name?: string
          section?: string | null
          subject?: string | null
          teacher_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "classes_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
        ]
      }
      comments: {
        Row: {
          author_id: string
          body: string
          created_at: string
          id: string
          submission_id: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          body: string
          created_at?: string
          id?: string
          submission_id: string
        }
        Update: {
          author_id?: string
          body?: string
          created_at?: string
          id?: string
          submission_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "comments_author_profile_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comments_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "submissions"
            referencedColumns: ["id"]
          },
        ]
      }
      department_members: {
        Row: {
          created_at: string
          department_id: string
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          department_id: string
          role: string
          user_id: string
        }
        Update: {
          created_at?: string
          department_id?: string
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "department_members_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "department_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      departments: {
        Row: {
          code: string | null
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          institution_id: string
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          code?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          institution_id: string
          name: string
          updated_at?: string
        }
        Update: {
          code?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          institution_id?: string
          name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "departments_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "departments_institution_id_fkey"
            columns: ["institution_id"]
            isOneToOne: false
            referencedRelation: "institutions"
            referencedColumns: ["id"]
          },
        ]
      }
      handwriting_transcriptions: {
        Row: {
          created_at: string
          file_id: string
          result: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          file_id: string
          result: NonNullable<Json>
        }
        Update: {
          created_at?: string
          file_id?: string
          result?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "handwriting_transcriptions_file_id_fkey"
            columns: ["file_id"]
            isOneToOne: true
            referencedRelation: "submission_files"
            referencedColumns: ["id"]
          },
        ]
      }
      institution_join_links: {
        Row: {
          code: string
          created_at: string
          department_id: string | null
          expires_at: string | null
          id: string
          institution_id: string
          is_active: boolean
          max_uses: number | null
          requires_approval: boolean
          role: string
          use_count: number
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          department_id?: string | null
          expires_at?: string | null
          id?: string
          institution_id: string
          is_active?: boolean
          max_uses?: number | null
          requires_approval: boolean
          role: string
          use_count?: number
        }
        Update: {
          code?: string
          created_at?: string
          department_id?: string | null
          expires_at?: string | null
          id?: string
          institution_id?: string
          is_active?: boolean
          max_uses?: number | null
          requires_approval?: boolean
          role?: string
          use_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "institution_join_links_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "institution_join_links_institution_id_fkey"
            columns: ["institution_id"]
            isOneToOne: false
            referencedRelation: "institutions"
            referencedColumns: ["id"]
          },
        ]
      }
      institution_join_requests: {
        Row: {
          created_at: string
          decided_at: string | null
          decided_by: string | null
          id: string
          institution_id: string
          role: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          id?: string
          institution_id: string
          role: string
          status?: string
          user_id: string
        }
        Update: {
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          id?: string
          institution_id?: string
          role?: string
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "institution_join_requests_decided_by_fkey"
            columns: ["decided_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "institution_join_requests_institution_id_fkey"
            columns: ["institution_id"]
            isOneToOne: false
            referencedRelation: "institutions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "institution_join_requests_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      institutions: {
        Row: {
          city: string | null
          code: string | null
          created_at: string
          created_by: string | null
          id: string
          name: string
          plan_code: string | null
        }
        ComputedFields: never
        Insert: {
          city?: string | null
          code?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          name: string
          plan_code?: string | null
        }
        Update: {
          city?: string | null
          code?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          name?: string
          plan_code?: string | null
        }
        Relationships: []
      }
      notification_preferences: {
        Row: {
          announcements: boolean
          deadline_reminders: boolean
          email_enabled: boolean
          grading: boolean
          new_assignments: boolean
          submissions: boolean
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          announcements?: boolean
          deadline_reminders?: boolean
          email_enabled?: boolean
          grading?: boolean
          new_assignments?: boolean
          submissions?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          announcements?: boolean
          deadline_reminders?: boolean
          email_enabled?: boolean
          grading?: boolean
          new_assignments?: boolean
          submissions?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      notifications: {
        Row: {
          body: string | null
          created_at: string
          id: string
          kind: string
          link: string | null
          read_at: string | null
          ref_id: string | null
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          created_at?: string
          id?: string
          kind?: string
          link?: string | null
          read_at?: string | null
          ref_id?: string | null
          title: string
          user_id: string
        }
        Update: {
          body?: string | null
          created_at?: string
          id?: string
          kind?: string
          link?: string | null
          read_at?: string | null
          ref_id?: string | null
          title?: string
          user_id?: string
        }
        Relationships: []
      }
      paste_violations: {
        Row: {
          id: string
          kind: string
          occurred_at: string
          student_id: string
          submission_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          kind: string
          occurred_at?: string
          student_id: string
          submission_id: string
        }
        Update: {
          id?: string
          kind?: string
          occurred_at?: string
          student_id?: string
          submission_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "paste_violations_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "submissions"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_orders: {
        Row: {
          amount_paise: number
          created_at: string
          currency: string
          id: string
          paid_at: string | null
          plan_id: string
          razorpay_order_id: string | null
          razorpay_payment_id: string | null
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount_paise: number
          created_at?: string
          currency?: string
          id?: string
          paid_at?: string | null
          plan_id: string
          razorpay_order_id?: string | null
          razorpay_payment_id?: string | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          amount_paise?: number
          created_at?: string
          currency?: string
          id?: string
          paid_at?: string | null
          plan_id?: string
          razorpay_order_id?: string | null
          razorpay_payment_id?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_orders_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "billing_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      platform_bootstrap: {
        Row: {
          admin_initialized: boolean
          created_at: string
          id: boolean
          initialized_at: string | null
          initialized_by: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          admin_initialized?: boolean
          created_at?: string
          id?: boolean
          initialized_at?: string | null
          initialized_by?: string | null
          updated_at?: string
        }
        Update: {
          admin_initialized?: boolean
          created_at?: string
          id?: boolean
          initialized_at?: string | null
          initialized_by?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          email: string | null
          full_name: string
          id: string
          institution: string | null
          institution_id: string | null
          is_active: boolean
          role: string | null
          role_confirmed_at: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          email?: string | null
          full_name?: string
          id: string
          institution?: string | null
          institution_id?: string | null
          is_active?: boolean
          role?: string | null
          role_confirmed_at?: string | null
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          email?: string | null
          full_name?: string
          id?: string
          institution?: string | null
          institution_id?: string | null
          is_active?: boolean
          role?: string | null
          role_confirmed_at?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_institution_id_fkey"
            columns: ["institution_id"]
            isOneToOne: false
            referencedRelation: "institutions"
            referencedColumns: ["id"]
          },
        ]
      }
      question_bank: {
        Row: {
          archived: boolean
          class_id: string | null
          correct: NonNullable<Json>
          created_at: string
          difficulty: Database["public"]["Enums"]["quiz_difficulty"]
          explanation: string | null
          id: string
          options: NonNullable<Json>
          owner_id: string
          points: number
          prompt: string
          subject: string | null
          topic: string | null
          type: Database["public"]["Enums"]["quiz_question_type"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          archived?: boolean
          class_id?: string | null
          correct?: NonNullable<Json>
          created_at?: string
          difficulty?: Database["public"]["Enums"]["quiz_difficulty"]
          explanation?: string | null
          id?: string
          options?: NonNullable<Json>
          owner_id: string
          points?: number
          prompt: string
          subject?: string | null
          topic?: string | null
          type?: Database["public"]["Enums"]["quiz_question_type"]
          updated_at?: string
        }
        Update: {
          archived?: boolean
          class_id?: string | null
          correct?: NonNullable<Json>
          created_at?: string
          difficulty?: Database["public"]["Enums"]["quiz_difficulty"]
          explanation?: string | null
          id?: string
          options?: NonNullable<Json>
          owner_id?: string
          points?: number
          prompt?: string
          subject?: string | null
          topic?: string | null
          type?: Database["public"]["Enums"]["quiz_question_type"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "question_bank_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
        ]
      }
      quiz_answers: {
        Row: {
          attempt_id: string
          awarded_points: number | null
          created_at: string
          feedback: string | null
          id: string
          is_correct: boolean | null
          question_id: string
          response: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attempt_id: string
          awarded_points?: number | null
          created_at?: string
          feedback?: string | null
          id?: string
          is_correct?: boolean | null
          question_id: string
          response?: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          attempt_id?: string
          awarded_points?: number | null
          created_at?: string
          feedback?: string | null
          id?: string
          is_correct?: boolean | null
          question_id?: string
          response?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "quiz_answers_attempt_id_fkey"
            columns: ["attempt_id"]
            isOneToOne: false
            referencedRelation: "quiz_attempts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quiz_answers_question_id_fkey"
            columns: ["question_id"]
            isOneToOne: false
            referencedRelation: "quiz_questions"
            referencedColumns: ["id"]
          },
        ]
      }
      quiz_attempts: {
        Row: {
          attempt_no: number
          created_at: string
          graded_at: string | null
          id: string
          lock_reason: string | null
          locked_at: string | null
          max_score: number | null
          needs_manual_grading: boolean
          question_order: NonNullable<Json>
          quiz_id: string
          score: number | null
          started_at: string
          status: Database["public"]["Enums"]["quiz_attempt_status"]
          student_id: string
          submitted_at: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attempt_no?: number
          created_at?: string
          graded_at?: string | null
          id?: string
          lock_reason?: string | null
          locked_at?: string | null
          max_score?: number | null
          needs_manual_grading?: boolean
          question_order?: NonNullable<Json>
          quiz_id: string
          score?: number | null
          started_at?: string
          status?: Database["public"]["Enums"]["quiz_attempt_status"]
          student_id: string
          submitted_at?: string | null
          updated_at?: string
        }
        Update: {
          attempt_no?: number
          created_at?: string
          graded_at?: string | null
          id?: string
          lock_reason?: string | null
          locked_at?: string | null
          max_score?: number | null
          needs_manual_grading?: boolean
          question_order?: NonNullable<Json>
          quiz_id?: string
          score?: number | null
          started_at?: string
          status?: Database["public"]["Enums"]["quiz_attempt_status"]
          student_id?: string
          submitted_at?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "quiz_attempts_quiz_id_fkey"
            columns: ["quiz_id"]
            isOneToOne: false
            referencedRelation: "quizzes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quiz_attempts_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      quiz_questions: {
        Row: {
          correct: NonNullable<Json>
          created_at: string
          difficulty: Database["public"]["Enums"]["quiz_difficulty"]
          explanation: string | null
          id: string
          options: NonNullable<Json>
          points: number
          position: number
          prompt: string
          quiz_id: string
          type: Database["public"]["Enums"]["quiz_question_type"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          correct?: NonNullable<Json>
          created_at?: string
          difficulty?: Database["public"]["Enums"]["quiz_difficulty"]
          explanation?: string | null
          id?: string
          options?: NonNullable<Json>
          points?: number
          position?: number
          prompt: string
          quiz_id: string
          type?: Database["public"]["Enums"]["quiz_question_type"]
          updated_at?: string
        }
        Update: {
          correct?: NonNullable<Json>
          created_at?: string
          difficulty?: Database["public"]["Enums"]["quiz_difficulty"]
          explanation?: string | null
          id?: string
          options?: NonNullable<Json>
          points?: number
          position?: number
          prompt?: string
          quiz_id?: string
          type?: Database["public"]["Enums"]["quiz_question_type"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "quiz_questions_quiz_id_fkey"
            columns: ["quiz_id"]
            isOneToOne: false
            referencedRelation: "quizzes"
            referencedColumns: ["id"]
          },
        ]
      }
      quiz_violations: {
        Row: {
          attempt_id: string
          away_ms: number
          id: string
          kind: string
          locked: boolean
          occurred_at: string
          quiz_id: string
          student_id: string
        }
        ComputedFields: never
        Insert: {
          attempt_id: string
          away_ms?: number
          id?: string
          kind: string
          locked?: boolean
          occurred_at?: string
          quiz_id: string
          student_id: string
        }
        Update: {
          attempt_id?: string
          away_ms?: number
          id?: string
          kind?: string
          locked?: boolean
          occurred_at?: string
          quiz_id?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "quiz_violations_attempt_id_fkey"
            columns: ["attempt_id"]
            isOneToOne: false
            referencedRelation: "quiz_attempts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quiz_violations_quiz_id_fkey"
            columns: ["quiz_id"]
            isOneToOne: false
            referencedRelation: "quizzes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quiz_violations_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      quizzes: {
        Row: {
          archived: boolean
          assignment_id: string | null
          auto_submit: boolean
          class_id: string
          created_at: string
          description: string | null
          end_at: string | null
          id: string
          kind: Database["public"]["Enums"]["quiz_kind"]
          lockdown_enabled: boolean
          max_attempts: number
          passing_marks: number
          published: boolean
          randomize_choices: boolean
          randomize_questions: boolean
          show_results: boolean
          start_at: string | null
          subject: string | null
          teacher_id: string
          time_limit_minutes: number | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          archived?: boolean
          assignment_id?: string | null
          auto_submit?: boolean
          class_id: string
          created_at?: string
          description?: string | null
          end_at?: string | null
          id?: string
          kind?: Database["public"]["Enums"]["quiz_kind"]
          lockdown_enabled?: boolean
          max_attempts?: number
          passing_marks?: number
          published?: boolean
          randomize_choices?: boolean
          randomize_questions?: boolean
          show_results?: boolean
          start_at?: string | null
          subject?: string | null
          teacher_id: string
          time_limit_minutes?: number | null
          title: string
          updated_at?: string
        }
        Update: {
          archived?: boolean
          assignment_id?: string | null
          auto_submit?: boolean
          class_id?: string
          created_at?: string
          description?: string | null
          end_at?: string | null
          id?: string
          kind?: Database["public"]["Enums"]["quiz_kind"]
          lockdown_enabled?: boolean
          max_attempts?: number
          passing_marks?: number
          published?: boolean
          randomize_choices?: boolean
          randomize_questions?: boolean
          show_results?: boolean
          start_at?: string | null
          subject?: string | null
          teacher_id?: string
          time_limit_minutes?: number | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "quizzes_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "assignments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quizzes_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
        ]
      }
      razorpay_orders: {
        Row: {
          amount_paise: number
          created_at: string
          currency: string
          id: string
          plan_id: string
          razorpay_order_id: string
          razorpay_payment_id: string | null
          status: string
          user_id: string
          verified_at: string | null
        }
        ComputedFields: never
        Insert: {
          amount_paise: number
          created_at?: string
          currency?: string
          id?: string
          plan_id: string
          razorpay_order_id: string
          razorpay_payment_id?: string | null
          status?: string
          user_id: string
          verified_at?: string | null
        }
        Update: {
          amount_paise?: number
          created_at?: string
          currency?: string
          id?: string
          plan_id?: string
          razorpay_order_id?: string
          razorpay_payment_id?: string | null
          status?: string
          user_id?: string
          verified_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "razorpay_orders_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "billing_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      rubric_criteria: {
        Row: {
          description: string | null
          id: string
          max_points: number
          position: number
          rubric_id: string
          title: string
        }
        ComputedFields: never
        Insert: {
          description?: string | null
          id?: string
          max_points?: number
          position?: number
          rubric_id: string
          title: string
        }
        Update: {
          description?: string | null
          id?: string
          max_points?: number
          position?: number
          rubric_id?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "rubric_criteria_rubric_id_fkey"
            columns: ["rubric_id"]
            isOneToOne: false
            referencedRelation: "rubrics"
            referencedColumns: ["id"]
          },
        ]
      }
      rubric_grades: {
        Row: {
          awarded_points: number
          created_at: string
          criterion_id: string
          feedback: string | null
          graded_by: string
          id: string
          level_id: string | null
          submission_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          awarded_points?: number
          created_at?: string
          criterion_id: string
          feedback?: string | null
          graded_by: string
          id?: string
          level_id?: string | null
          submission_id: string
          updated_at?: string
        }
        Update: {
          awarded_points?: number
          created_at?: string
          criterion_id?: string
          feedback?: string | null
          graded_by?: string
          id?: string
          level_id?: string | null
          submission_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "rubric_grades_criterion_id_fkey"
            columns: ["criterion_id"]
            isOneToOne: false
            referencedRelation: "rubric_criteria"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rubric_grades_level_id_fkey"
            columns: ["level_id"]
            isOneToOne: false
            referencedRelation: "rubric_levels"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rubric_grades_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "submissions"
            referencedColumns: ["id"]
          },
        ]
      }
      rubric_levels: {
        Row: {
          criterion_id: string
          description: string | null
          id: string
          label: string
          points: number
          position: number
        }
        ComputedFields: never
        Insert: {
          criterion_id: string
          description?: string | null
          id?: string
          label: string
          points?: number
          position?: number
        }
        Update: {
          criterion_id?: string
          description?: string | null
          id?: string
          label?: string
          points?: number
          position?: number
        }
        Relationships: [
          {
            foreignKeyName: "rubric_levels_criterion_id_fkey"
            columns: ["criterion_id"]
            isOneToOne: false
            referencedRelation: "rubric_criteria"
            referencedColumns: ["id"]
          },
        ]
      }
      rubrics: {
        Row: {
          created_at: string
          description: string | null
          id: string
          owner_id: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          owner_id: string
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          owner_id?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      student_badges: {
        Row: {
          awarded_at: string
          awarded_by: string | null
          badge_id: string
          class_id: string | null
          id: string
          reason: string | null
          student_id: string
        }
        ComputedFields: never
        Insert: {
          awarded_at?: string
          awarded_by?: string | null
          badge_id: string
          class_id?: string | null
          id?: string
          reason?: string | null
          student_id: string
        }
        Update: {
          awarded_at?: string
          awarded_by?: string | null
          badge_id?: string
          class_id?: string | null
          id?: string
          reason?: string | null
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_badges_awarded_by_fkey"
            columns: ["awarded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_badges_badge_id_fkey"
            columns: ["badge_id"]
            isOneToOne: false
            referencedRelation: "badges"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_badges_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_badges_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      student_points: {
        Row: {
          class_id: string | null
          created_at: string
          id: string
          note: string | null
          points: number
          reference_id: string | null
          source: string
          student_id: string
        }
        ComputedFields: never
        Insert: {
          class_id?: string | null
          created_at?: string
          id?: string
          note?: string | null
          points?: number
          reference_id?: string | null
          source: string
          student_id: string
        }
        Update: {
          class_id?: string | null
          created_at?: string
          id?: string
          note?: string | null
          points?: number
          reference_id?: string | null
          source?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_points_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_points_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      submission_files: {
        Row: {
          caption: string | null
          created_at: string
          file_name: string
          id: string
          kind: string
          mime_type: string | null
          page_order: number
          size_bytes: number | null
          storage_path: string
          submission_id: string
        }
        ComputedFields: never
        Insert: {
          caption?: string | null
          created_at?: string
          file_name: string
          id?: string
          kind?: string
          mime_type?: string | null
          page_order?: number
          size_bytes?: number | null
          storage_path: string
          submission_id: string
        }
        Update: {
          caption?: string | null
          created_at?: string
          file_name?: string
          id?: string
          kind?: string
          mime_type?: string | null
          page_order?: number
          size_bytes?: number | null
          storage_path?: string
          submission_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "submission_files_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "submissions"
            referencedColumns: ["id"]
          },
        ]
      }
      submissions: {
        Row: {
          assignment_id: string
          created_at: string
          grade_released: boolean
          id: string
          improvement_notes: string | null
          is_late: boolean
          marks_awarded: number | null
          mode: string
          paste_violation_count: number
          reviewed_at: string | null
          status: Database["public"]["Enums"]["submission_status"]
          student_id: string
          submitted_at: string | null
          teacher_feedback: string | null
          typed_blocks: NonNullable<Json>
          typed_content: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assignment_id: string
          created_at?: string
          grade_released?: boolean
          id?: string
          improvement_notes?: string | null
          is_late?: boolean
          marks_awarded?: number | null
          mode?: string
          paste_violation_count?: number
          reviewed_at?: string | null
          status?: Database["public"]["Enums"]["submission_status"]
          student_id: string
          submitted_at?: string | null
          teacher_feedback?: string | null
          typed_blocks?: NonNullable<Json>
          typed_content?: string | null
          updated_at?: string
        }
        Update: {
          assignment_id?: string
          created_at?: string
          grade_released?: boolean
          id?: string
          improvement_notes?: string | null
          is_late?: boolean
          marks_awarded?: number | null
          mode?: string
          paste_violation_count?: number
          reviewed_at?: string | null
          status?: Database["public"]["Enums"]["submission_status"]
          student_id?: string
          submitted_at?: string | null
          teacher_feedback?: string | null
          typed_blocks?: NonNullable<Json>
          typed_content?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "submissions_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "assignments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "submissions_student_profile_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      subscriptions: {
        Row: {
          created_at: string
          expires_at: string | null
          id: string
          plan_id: string
          provider: string | null
          provider_subscription_id: string | null
          started_at: string
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_at?: string | null
          id?: string
          plan_id: string
          provider?: string | null
          provider_subscription_id?: string | null
          started_at?: string
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          expires_at?: string | null
          id?: string
          plan_id?: string
          provider?: string | null
          provider_subscription_id?: string | null
          started_at?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "subscriptions_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "billing_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      _caller_admins_department: {
        Args: { _department_id: string }
        Returns: boolean
      }
      _caller_has_feature: { Args: { _key: string }; Returns: boolean }
      _caller_has_role: {
        Args: { _role: Database["public"]["Enums"]["app_role"] }
        Returns: boolean
      }
      _caller_is_active: { Args: Record<PropertyKey, never>; Returns: boolean }
      _can_manage_institution: {
        Args: { _institution_id: string }
        Returns: boolean
      }
      _department_institution: {
        Args: { _department_id: string }
        Returns: string
      }
      _has_role_any: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      _is_active_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      _is_class_member_any: {
        Args: { _class_id: string; _user_id: string }
        Returns: boolean
      }
      _new_co_teacher_code: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      _new_institution_join_code: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      _place_student_in_department: {
        Args: { _department_id: string; _user_id: string }
        Returns: undefined
      }
      admin_set_user_active: {
        Args: { _active: boolean; _user_id: string }
        Returns: undefined
      }
      admin_set_user_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: undefined
      }
      admin_transfer_class: {
        Args: { _class_id: string; _new_teacher: string }
        Returns: undefined
      }
      ai_credit_carry: {
        Args: { _lim: number; _month: string; _pool: string }
        Returns: number
      }
      assert_assignment_upload_quota: {
        Args: { _object_name: string; _size: number }
        Returns: boolean
      }
      assert_storage_available: {
        Args: { _additional_bytes: number }
        Returns: boolean
      }
      assign_department_members: {
        Args: { _department_id: string; _user_ids: string[] }
        Returns: Json
      }
      bootstrap_first_admin: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      can_award_class_points: {
        Args: { _class_id: string; _student_id: string }
        Returns: boolean
      }
      can_view_announcement: {
        Args: { _announcement_id: string; _user_id: string }
        Returns: boolean
      }
      can_view_assignment: {
        Args: { _assignment_id: string; _user_id: string }
        Returns: boolean
      }
      can_view_quiz: {
        Args: { _quiz_id: string; _user_id: string }
        Returns: boolean
      }
      can_view_submission: {
        Args: { _submission_id: string; _user_id: string }
        Returns: boolean
      }
      class_has_feature: {
        Args: { _class_id: string; _key: string }
        Returns: boolean
      }
      complete_razorpay_order: {
        Args: { _order_id: string; _payment_id: string; _user_id: string }
        Returns: Json
      }
      confirm_account_role: {
        Args: { _role: Database["public"]["Enums"]["app_role"] }
        Returns: boolean
      }
      current_plan_code: { Args: { _user_id: string }; Returns: string }
      decide_institution_join_request: {
        Args: {
          _approve: boolean
          _department_id?: string
          _request_id: string
        }
        Returns: undefined
      }
      enforce_csv_import_feature: {
        Args: { _class_id: string }
        Returns: boolean
      }
      enroll_students_in_class: {
        Args: { _class_id: string; _user_ids: string[] }
        Returns: Json
      }
      generate_due_reminders: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      get_ai_credit_summary: { Args: { _class_id?: string }; Returns: Json }
      get_class_join_code: { Args: { _class_id: string }; Returns: string }
      get_class_roster: {
        Args: { _class_id: string }
        Returns: {
          er_no: string
          full_name: string
          id: string
          joined_at: string
          member_role: string
          roll_no: string
          sr_no: string
          student_id: string
        }[]
      }
      get_co_teacher_code: { Args: { _class_id: string }; Returns: string }
      get_department_join_link: {
        Args: { _department_id: string }
        Returns: Json
      }
      get_institution_join_links: {
        Args: { _institution_id: string }
        Returns: Json
      }
      get_my_institution: { Args: Record<PropertyKey, never>; Returns: Json }
      get_my_submission: {
        Args: { _assignment_id?: string; _submission_id?: string }
        Returns: Json
      }
      get_profile_emails: {
        Args: { _ids: string[] }
        Returns: {
          email: string
          id: string
        }[]
      }
      get_profile_summaries: {
        Args: { _ids: string[] }
        Returns: {
          full_name: string
          id: string
        }[]
      }
      get_progress_report: {
        Args: { _class_id?: string; _student_id: string }
        Returns: Json
      }
      get_quiz_explanations: {
        Args: { _attempt_id: string }
        Returns: {
          correct: Json
          explanation: string
          question_id: string
        }[]
      }
      get_quiz_question_counts: {
        Args: { _quiz_ids: string[] }
        Returns: {
          question_count: number
          quiz_id: string
          total_points: number
        }[]
      }
      get_quiz_questions_for_student: {
        Args: { _quiz_id: string }
        Returns: {
          difficulty: Database["public"]["Enums"]["quiz_difficulty"]
          id: string
          options: Json
          points: number
          prompt: string
          q_position: number
          type: Database["public"]["Enums"]["quiz_question_type"]
        }[]
      }
      get_storage_usage: { Args: { _user_id?: string }; Returns: number }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      institution_admin_overview: {
        Args: { _institution_id: string }
        Returns: Json
      }
      institution_plan_code: {
        Args: { _institution_id: string }
        Returns: string
      }
      is_assignment_owner: {
        Args: { _assignment_id: string; _user_id: string }
        Returns: boolean
      }
      is_class_member: {
        Args: { _class_id: string; _user_id: string }
        Returns: boolean
      }
      is_class_teacher: {
        Args: { _class_id: string; _user_id: string }
        Returns: boolean
      }
      is_department_member: {
        Args: { _department_id: string }
        Returns: boolean
      }
      is_institution_admin: {
        Args: { _institution_id: string }
        Returns: boolean
      }
      join_class_by_code: {
        Args: {
          _code: string
          _er_no: string
          _full_name: string
          _roll_no: string
          _sr_no: string
        }
        Returns: string
      }
      join_institution_with_code: { Args: { _code: string }; Returns: Json }
      leave_class: { Args: { _class_id: string }; Returns: undefined }
      list_department_classes: {
        Args: { _department_id: string }
        Returns: Json
      }
      list_department_students: {
        Args: { _department_id: string }
        Returns: Json
      }
      list_institution_join_requests: {
        Args: { _institution_id: string }
        Returns: Json
      }
      list_institution_people: {
        Args: { _institution_id: string }
        Returns: Json
      }
      list_my_departments: { Args: Record<PropertyKey, never>; Returns: Json }
      owns_attempt: {
        Args: { _attempt_id: string; _user_id: string }
        Returns: boolean
      }
      owns_quiz: {
        Args: { _quiz_id: string; _user_id: string }
        Returns: boolean
      }
      owns_submission: {
        Args: { _submission_id: string; _user_id: string }
        Returns: boolean
      }
      owns_submission_for_assignment: {
        Args: { _assignment_id: string; _user_id: string }
        Returns: boolean
      }
      plan_has_feature: {
        Args: { _key: string; _user_id: string }
        Returns: boolean
      }
      plan_limit: { Args: { _key: string; _user_id: string }; Returns: number }
      plan_rank: { Args: { _code: string }; Returns: number }
      plan_remove_branding: { Args: { _user_id: string }; Returns: boolean }
      preview_class_join: { Args: { _code: string }; Returns: Json }
      preview_institution_join: { Args: { _code: string }; Returns: Json }
      regenerate_co_teacher_code: {
        Args: { _class_id: string }
        Returns: string
      }
      regenerate_department_join_link: {
        Args: { _department_id: string }
        Returns: string
      }
      regenerate_institution_join_link: {
        Args: { _institution_id: string; _role: string }
        Returns: string
      }
      release_ai_questions: { Args: { _ledger_id: string }; Returns: undefined }
      remove_department_member: {
        Args: { _department_id: string; _user_id: string }
        Returns: undefined
      }
      request_co_teacher_access: {
        Args: { _code: string; _full_name: string }
        Returns: string
      }
      reserve_ai_credits: {
        Args: { _action: string; _class_id?: string; _units: number }
        Returns: string
      }
      reserve_ai_questions: { Args: { _requested: number }; Returns: string }
      respond_co_teacher_request: {
        Args: { _approve: boolean; _request_id: string }
        Returns: undefined
      }
      reviews_attempt: {
        Args: { _attempt_id: string; _user_id: string }
        Returns: boolean
      }
      reviews_submission: {
        Args: { _submission_id: string; _user_id: string }
        Returns: boolean
      }
      selected_can_read_private_profile: {
        Args: { _id: string }
        Returns: boolean
      }
      selected_class_read_feature: {
        Args: { _class_id: string; _key: string }
        Returns: boolean
      }
      selected_department_member_active: {
        Args: { _user_id: string }
        Returns: boolean
      }
      selected_rubric_read_feature: {
        Args: { _rubric_id: string }
        Returns: boolean
      }
      selected_submission_object_writable: {
        Args: { _name: string }
        Returns: boolean
      }
      set_institution_plan: {
        Args: { _institution_id: string; _plan_code: string }
        Returns: undefined
      }
      settle_ai_credits: {
        Args: {
          _actor: string
          _ledger_id: string
          _model?: string
          _provider?: string
          _units: number
        }
        Returns: undefined
      }
      settle_ai_questions: {
        Args: {
          _input_tokens: number
          _ledger_id: string
          _model: string
          _output_tokens: number
          _provider: string
          _successful: number
        }
        Returns: undefined
      }
      shares_class_with: { Args: { _a: string; _b: string }; Returns: boolean }
      update_class_member_identity: {
        Args: {
          _class_id: string
          _er_no: string
          _full_name: string
          _member_id: string
          _roll_no: string
          _sr_no: string
        }
        Returns: undefined
      }
      update_department_join_link: {
        Args: {
          _department_id: string
          _expires_at: string
          _is_active: boolean
          _max_uses: number
        }
        Returns: undefined
      }
      update_institution_join_link: {
        Args: {
          _expires_at: string
          _institution_id: string
          _is_active: boolean
          _max_uses: number
          _requires_approval: boolean
          _role: string
        }
        Returns: undefined
      }
      user_has_feature: { Args: { _feature: string }; Returns: boolean }
    }
    Enums: {
      app_role: "student" | "teacher" | "admin" | "institution_admin"
      quiz_attempt_status:
        | "in_progress"
        | "submitted"
        | "graded"
        | "locked"
        | "expired"
      quiz_difficulty: "easy" | "medium" | "hard"
      quiz_kind: "practice" | "timed" | "scheduled" | "exam"
      quiz_question_type:
        | "mcq"
        | "multi_select"
        | "true_false"
        | "fill_blank"
        | "short_answer"
        | "essay"
      submission_status:
        | "not_started"
        | "in_progress"
        | "submitted"
        | "late"
        | "reviewed"
        | "returned"
        | "completed"
      submission_type: "handwritten" | "typed" | "either"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["student", "teacher", "admin", "institution_admin"],
      quiz_attempt_status: [
        "in_progress",
        "submitted",
        "graded",
        "locked",
        "expired",
      ],
      quiz_difficulty: ["easy", "medium", "hard"],
      quiz_kind: ["practice", "timed", "scheduled", "exam"],
      quiz_question_type: [
        "mcq",
        "multi_select",
        "true_false",
        "fill_blank",
        "short_answer",
        "essay",
      ],
      submission_status: [
        "not_started",
        "in_progress",
        "submitted",
        "late",
        "reviewed",
        "returned",
        "completed",
      ],
      submission_type: ["handwritten", "typed", "either"],
    },
  },
} as const
