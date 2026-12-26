
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "audit_logs": {
                  Row: {
                    "action": string,"actor_id": string | null,"coach_id": string | null,"created_at": string,"entity_id": string | null,"entity_type": string,"id": string,"new_value": Json | null,"previous_value": Json | null
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"actor_id"?: string | null,"coach_id"?: string | null,"created_at"?: string,"entity_id"?: string | null,"entity_type": string,"id"?: string,"new_value"?: Json | null,"previous_value"?: Json | null
                  }
                  Update: {
                    "action"?: string,"actor_id"?: string | null,"coach_id"?: string | null,"created_at"?: string,"entity_id"?: string | null,"entity_type"?: string,"id"?: string,"new_value"?: Json | null,"previous_value"?: Json | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "audit_logs_actor_id_fkey"
      columns: ["actor_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "audit_logs_coach_id_fkey"
      columns: ["coach_id"]
isOneToOne: false
      referencedRelation: "coaches"
      referencedColumns: ["id"]
    }
                  ]
                },"availability_exceptions": {
                  Row: {
                    "coach_id": string,"created_at": string,"end_time": string,"external_ref": string | null,"id": string,"location_id": string | null,"start_time": string,"title": string | null,"type": string
                  }
                  ComputedFields: never
                  Insert: {
                    "coach_id": string,"created_at"?: string,"end_time": string,"external_ref"?: string | null,"id"?: string,"location_id"?: string | null,"start_time": string,"title"?: string | null,"type": string
                  }
                  Update: {
                    "coach_id"?: string,"created_at"?: string,"end_time"?: string,"external_ref"?: string | null,"id"?: string,"location_id"?: string | null,"start_time"?: string,"title"?: string | null,"type"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "availability_exceptions_coach_id_fkey"
      columns: ["coach_id"]
isOneToOne: false
      referencedRelation: "coaches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "availability_exceptions_location_id_fkey"
      columns: ["location_id"]
isOneToOne: false
      referencedRelation: "training_locations"
      referencedColumns: ["id"]
    }
                  ]
                },"availability_rules": {
                  Row: {
                    "active": boolean,"coach_id": string,"created_at": string,"day_of_week": number,"end_time": string,"id": string,"location_id": string | null,"start_time": string,"valid_from": string | null,"valid_until": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"coach_id": string,"created_at"?: string,"day_of_week": number,"end_time": string,"id"?: string,"location_id"?: string | null,"start_time": string,"valid_from"?: string | null,"valid_until"?: string | null
                  }
                  Update: {
                    "active"?: boolean,"coach_id"?: string,"created_at"?: string,"day_of_week"?: number,"end_time"?: string,"id"?: string,"location_id"?: string | null,"start_time"?: string,"valid_from"?: string | null,"valid_until"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "availability_rules_coach_id_fkey"
      columns: ["coach_id"]
isOneToOne: false
      referencedRelation: "coaches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "availability_rules_location_id_fkey"
      columns: ["location_id"]
isOneToOne: false
      referencedRelation: "training_locations"
      referencedColumns: ["id"]
    }
                  ]
                },"coaches": {
                  Row: {
                    "business_name": string,"coach_name": string,"created_at": string,"currency": string,"default_locale": string,"email": string | null,"id": string,"logo_path": string | null,"onboarding_completed_at": string | null,"phone": string | null,"settings": NonNullable<Json>,"tagline": string | null,"timezone": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "business_name"?: string,"coach_name": string,"created_at"?: string,"currency"?: string,"default_locale"?: string,"email"?: string | null,"id"?: string,"logo_path"?: string | null,"onboarding_completed_at"?: string | null,"phone"?: string | null,"settings"?: NonNullable<Json>,"tagline"?: string | null,"timezone"?: string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "business_name"?: string,"coach_name"?: string,"created_at"?: string,"currency"?: string,"default_locale"?: string,"email"?: string | null,"id"?: string,"logo_path"?: string | null,"onboarding_completed_at"?: string | null,"phone"?: string | null,"settings"?: NonNullable<Json>,"tagline"?: string | null,"timezone"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "coaches_user_id_fkey"
      columns: ["user_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"content_assignments": {
                  Row: {
                    "assigned_at": string,"completed_at": string | null,"content_id": string,"id": string,"opened_at": string | null,"player_id": string,"session_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "assigned_at"?: string,"completed_at"?: string | null,"content_id": string,"id"?: string,"opened_at"?: string | null,"player_id": string,"session_id"?: string | null
                  }
                  Update: {
                    "assigned_at"?: string,"completed_at"?: string | null,"content_id"?: string,"id"?: string,"opened_at"?: string | null,"player_id"?: string,"session_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "content_assignments_content_id_fkey"
      columns: ["content_id"]
isOneToOne: false
      referencedRelation: "educational_content"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "content_assignments_player_id_fkey"
      columns: ["player_id"]
isOneToOne: false
      referencedRelation: "players"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "content_assignments_session_id_fkey"
      columns: ["session_id"]
isOneToOne: false
      referencedRelation: "training_sessions"
      referencedColumns: ["id"]
    }
                  ]
                },"content_topics": {
                  Row: {
                    "content_id": string,"topic_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "content_id": string,"topic_id": string
                  }
                  Update: {
                    "content_id"?: string,"topic_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "content_topics_content_id_fkey"
      columns: ["content_id"]
isOneToOne: false
      referencedRelation: "educational_content"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "content_topics_topic_id_fkey"
      columns: ["topic_id"]
isOneToOne: false
      referencedRelation: "learning_topics"
      referencedColumns: ["id"]
    }
                  ]
                },"educational_content": {
                  Row: {
                    "body": string | null,"category": string | null,"coach_id": string,"created_at": string,"description": string | null,"duration_minutes": number | null,"external_url": string | null,"id": string,"storage_path": string | null,"thumbnail_url": string | null,"title": string,"type": string,"updated_at": string,"visibility": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body"?: string | null,"category"?: string | null,"coach_id": string,"created_at"?: string,"description"?: string | null,"duration_minutes"?: number | null,"external_url"?: string | null,"id"?: string,"storage_path"?: string | null,"thumbnail_url"?: string | null,"title": string,"type": string,"updated_at"?: string,"visibility"?: string
                  }
                  Update: {
                    "body"?: string | null,"category"?: string | null,"coach_id"?: string,"created_at"?: string,"description"?: string | null,"duration_minutes"?: number | null,"external_url"?: string | null,"id"?: string,"storage_path"?: string | null,"thumbnail_url"?: string | null,"title"?: string,"type"?: string,"updated_at"?: string,"visibility"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "educational_content_coach_id_fkey"
      columns: ["coach_id"]
isOneToOne: false
      referencedRelation: "coaches"
      referencedColumns: ["id"]
    }
                  ]
                },"learning_topics": {
                  Row: {
                    "active": boolean,"category": string | null,"coach_id": string,"created_at": string,"description": string | null,"id": string,"title": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"category"?: string | null,"coach_id": string,"created_at"?: string,"description"?: string | null,"id"?: string,"title": string
                  }
                  Update: {
                    "active"?: boolean,"category"?: string | null,"coach_id"?: string,"created_at"?: string,"description"?: string | null,"id"?: string,"title"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "learning_topics_coach_id_fkey"
      columns: ["coach_id"]
isOneToOne: false
      referencedRelation: "coaches"
      referencedColumns: ["id"]
    }
                  ]
                },"notification_preferences": {
                  Row: {
                    "channels": NonNullable<Json>,"promotional": boolean,"reminders": boolean,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "channels"?: NonNullable<Json>,"promotional"?: boolean,"reminders"?: boolean,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "channels"?: NonNullable<Json>,"promotional"?: boolean,"reminders"?: boolean,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "notification_preferences_user_id_fkey"
      columns: ["user_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"notifications": {
                  Row: {
                    "action_url": string | null,"coach_id": string | null,"created_at": string,"data": NonNullable<Json>,"dedupe_key": string | null,"id": string,"message": string,"read_at": string | null,"title": string,"type": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "action_url"?: string | null,"coach_id"?: string | null,"created_at"?: string,"data"?: NonNullable<Json>,"dedupe_key"?: string | null,"id"?: string,"message": string,"read_at"?: string | null,"title": string,"type": string,"user_id": string
                  }
                  Update: {
                    "action_url"?: string | null,"coach_id"?: string | null,"created_at"?: string,"data"?: NonNullable<Json>,"dedupe_key"?: string | null,"id"?: string,"message"?: string,"read_at"?: string | null,"title"?: string,"type"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "notifications_coach_id_fkey"
      columns: ["coach_id"]
isOneToOne: false
      referencedRelation: "coaches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "notifications_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"package_templates": {
                  Row: {
                    "coach_id": string,"created_at": string,"description": string | null,"id": string,"name": string,"price": number,"session_count": number,"sort_order": number,"status": string,"training_type": string,"updated_at": string,"validity_days": number
                  }
                  ComputedFields: never
                  Insert: {
                    "coach_id": string,"created_at"?: string,"description"?: string | null,"id"?: string,"name": string,"price": number,"session_count": number,"sort_order"?: number,"status"?: string,"training_type"?: string,"updated_at"?: string,"validity_days": number
                  }
                  Update: {
                    "coach_id"?: string,"created_at"?: string,"description"?: string | null,"id"?: string,"name"?: string,"price"?: number,"session_count"?: number,"sort_order"?: number,"status"?: string,"training_type"?: string,"updated_at"?: string,"validity_days"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "package_templates_coach_id_fkey"
      columns: ["coach_id"]
isOneToOne: false
      referencedRelation: "coaches"
      referencedColumns: ["id"]
    }
                  ]
                },"package_transactions": {
                  Row: {
                    "created_at": string,"created_by": string | null,"credit_amount": number,"id": string,"metadata": NonNullable<Json>,"player_package_id": string,"reason": string | null,"session_id": string | null,"transaction_type": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"credit_amount"?: number,"id"?: string,"metadata"?: NonNullable<Json>,"player_package_id": string,"reason"?: string | null,"session_id"?: string | null,"transaction_type": string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"credit_amount"?: number,"id"?: string,"metadata"?: NonNullable<Json>,"player_package_id"?: string,"reason"?: string | null,"session_id"?: string | null,"transaction_type"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "package_transactions_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "package_transactions_player_package_id_fkey"
      columns: ["player_package_id"]
isOneToOne: false
      referencedRelation: "player_packages"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "package_transactions_session_fk"
      columns: ["session_id"]
isOneToOne: false
      referencedRelation: "training_sessions"
      referencedColumns: ["id"]
    }
                  ]
                },"payments": {
                  Row: {
                    "amount": number,"coach_id": string,"created_at": string,"currency": string,"id": string,"idempotency_key": string | null,"method": string,"notes": string | null,"paid_at": string | null,"player_id": string,"provider": string,"provider_checkout_url": string | null,"provider_transaction_id": string | null,"recorded_by": string | null,"refunded_amount": number,"status": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"coach_id": string,"created_at"?: string,"currency"?: string,"id"?: string,"idempotency_key"?: string | null,"method": string,"notes"?: string | null,"paid_at"?: string | null,"player_id": string,"provider"?: string,"provider_checkout_url"?: string | null,"provider_transaction_id"?: string | null,"recorded_by"?: string | null,"refunded_amount"?: number,"status"?: string,"updated_at"?: string
                  }
                  Update: {
                    "amount"?: number,"coach_id"?: string,"created_at"?: string,"currency"?: string,"id"?: string,"idempotency_key"?: string | null,"method"?: string,"notes"?: string | null,"paid_at"?: string | null,"player_id"?: string,"provider"?: string,"provider_checkout_url"?: string | null,"provider_transaction_id"?: string | null,"recorded_by"?: string | null,"refunded_amount"?: number,"status"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "payments_coach_id_fkey"
      columns: ["coach_id"]
isOneToOne: false
      referencedRelation: "coaches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "payments_player_id_fkey"
      columns: ["player_id"]
isOneToOne: false
      referencedRelation: "players"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "payments_recorded_by_fkey"
      columns: ["recorded_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"player_invitations": {
                  Row: {
                    "accepted_at": string | null,"coach_id": string,"created_at": string,"created_by": string | null,"email": string,"expires_at": string,"id": string,"player_id": string,"revoked_at": string | null,"token_hash": string
                  }
                  ComputedFields: never
                  Insert: {
                    "accepted_at"?: string | null,"coach_id": string,"created_at"?: string,"created_by"?: string | null,"email": string,"expires_at": string,"id"?: string,"player_id": string,"revoked_at"?: string | null,"token_hash": string
                  }
                  Update: {
                    "accepted_at"?: string | null,"coach_id"?: string,"created_at"?: string,"created_by"?: string | null,"email"?: string,"expires_at"?: string,"id"?: string,"player_id"?: string,"revoked_at"?: string | null,"token_hash"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "player_invitations_coach_id_fkey"
      columns: ["coach_id"]
isOneToOne: false
      referencedRelation: "coaches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "player_invitations_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "player_invitations_player_id_fkey"
      columns: ["player_id"]
isOneToOne: false
      referencedRelation: "players"
      referencedColumns: ["id"]
    }
                  ]
                },"player_learning_topics": {
                  Row: {
                    "coach_feedback": string | null,"coach_id": string,"id": string,"player_id": string,"priority": string,"program_id": string | null,"status": string,"topic_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "coach_feedback"?: string | null,"coach_id": string,"id"?: string,"player_id": string,"priority"?: string,"program_id"?: string | null,"status"?: string,"topic_id": string,"updated_at"?: string
                  }
                  Update: {
                    "coach_feedback"?: string | null,"coach_id"?: string,"id"?: string,"player_id"?: string,"priority"?: string,"program_id"?: string | null,"status"?: string,"topic_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "player_learning_topics_coach_id_fkey"
      columns: ["coach_id"]
isOneToOne: false
      referencedRelation: "coaches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "player_learning_topics_player_id_fkey"
      columns: ["player_id"]
isOneToOne: false
      referencedRelation: "players"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "player_learning_topics_program_id_fkey"
      columns: ["program_id"]
isOneToOne: false
      referencedRelation: "training_programs"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "player_learning_topics_topic_id_fkey"
      columns: ["topic_id"]
isOneToOne: false
      referencedRelation: "learning_topics"
      referencedColumns: ["id"]
    }
                  ]
                },"player_packages": {
                  Row: {
                    "activated_at": string | null,"available_credits": number | null,"coach_id": string,"created_at": string,"expires_at": string | null,"id": string,"name": string,"package_template_id": string | null,"payment_id": string | null,"player_id": string,"price": number,"purchased_at": string,"reserved_credits": number,"status": string,"total_credits": number,"training_type": string,"updated_at": string,"used_credits": number,"validity_days": number
                  }
                  ComputedFields: never
                  Insert: {
                    "activated_at"?: string | null,"available_credits"?: never,"coach_id": string,"created_at"?: string,"expires_at"?: string | null,"id"?: string,"name": string,"package_template_id"?: string | null,"payment_id"?: string | null,"player_id": string,"price": number,"purchased_at"?: string,"reserved_credits"?: number,"status"?: string,"total_credits": number,"training_type"?: string,"updated_at"?: string,"used_credits"?: number,"validity_days": number
                  }
                  Update: {
                    "activated_at"?: string | null,"available_credits"?: never,"coach_id"?: string,"created_at"?: string,"expires_at"?: string | null,"id"?: string,"name"?: string,"package_template_id"?: string | null,"payment_id"?: string | null,"player_id"?: string,"price"?: number,"purchased_at"?: string,"reserved_credits"?: number,"status"?: string,"total_credits"?: number,"training_type"?: string,"updated_at"?: string,"used_credits"?: number,"validity_days"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "player_packages_coach_id_fkey"
      columns: ["coach_id"]
isOneToOne: false
      referencedRelation: "coaches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "player_packages_package_template_id_fkey"
      columns: ["package_template_id"]
isOneToOne: false
      referencedRelation: "package_templates"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "player_packages_payment_id_fkey"
      columns: ["payment_id"]
isOneToOne: false
      referencedRelation: "payments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "player_packages_player_id_fkey"
      columns: ["player_id"]
isOneToOne: false
      referencedRelation: "players"
      referencedColumns: ["id"]
    }
                  ]
                },"player_private_notes": {
                  Row: {
                    "coach_id": string,"notes": string,"player_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "coach_id": string,"notes"?: string,"player_id": string,"updated_at"?: string
                  }
                  Update: {
                    "coach_id"?: string,"notes"?: string,"player_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "player_private_notes_coach_id_fkey"
      columns: ["coach_id"]
isOneToOne: false
      referencedRelation: "coaches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "player_private_notes_player_id_fkey"
      columns: ["player_id"]
isOneToOne: true
      referencedRelation: "players"
      referencedColumns: ["id"]
    }
                  ]
                },"players": {
                  Row: {
                    "club": string | null,"coach_id": string,"created_at": string,"date_of_birth": string | null,"email": string | null,"first_name": string,"goals": string | null,"guardian_email": string | null,"guardian_name": string | null,"guardian_phone": string | null,"guardian_relation": string | null,"id": string,"last_minute_opt_in": boolean,"last_name": string,"level": string | null,"phone": string | null,"position": string | null,"profile_image_path": string | null,"promo_opt_in": boolean,"status": string,"updated_at": string,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "club"?: string | null,"coach_id": string,"created_at"?: string,"date_of_birth"?: string | null,"email"?: string | null,"first_name": string,"goals"?: string | null,"guardian_email"?: string | null,"guardian_name"?: string | null,"guardian_phone"?: string | null,"guardian_relation"?: string | null,"id"?: string,"last_minute_opt_in"?: boolean,"last_name": string,"level"?: string | null,"phone"?: string | null,"position"?: string | null,"profile_image_path"?: string | null,"promo_opt_in"?: boolean,"status"?: string,"updated_at"?: string,"user_id"?: string | null
                  }
                  Update: {
                    "club"?: string | null,"coach_id"?: string,"created_at"?: string,"date_of_birth"?: string | null,"email"?: string | null,"first_name"?: string,"goals"?: string | null,"guardian_email"?: string | null,"guardian_name"?: string | null,"guardian_phone"?: string | null,"guardian_relation"?: string | null,"id"?: string,"last_minute_opt_in"?: boolean,"last_name"?: string,"level"?: string | null,"phone"?: string | null,"position"?: string | null,"profile_image_path"?: string | null,"promo_opt_in"?: boolean,"status"?: string,"updated_at"?: string,"user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "players_coach_id_fkey"
      columns: ["coach_id"]
isOneToOne: false
      referencedRelation: "coaches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "players_user_id_fkey"
      columns: ["user_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "created_at": string,"email": string,"full_name": string | null,"id": string,"locale": string,"role": string,"status": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"email": string,"full_name"?: string | null,"id": string,"locale"?: string,"role"?: string,"status"?: string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"email"?: string,"full_name"?: string | null,"id"?: string,"locale"?: string,"role"?: string,"status"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"session_private_notes": {
                  Row: {
                    "coach_id": string,"notes": string,"session_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "coach_id": string,"notes"?: string,"session_id": string,"updated_at"?: string
                  }
                  Update: {
                    "coach_id"?: string,"notes"?: string,"session_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "session_private_notes_coach_id_fkey"
      columns: ["coach_id"]
isOneToOne: false
      referencedRelation: "coaches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "session_private_notes_session_id_fkey"
      columns: ["session_id"]
isOneToOne: true
      referencedRelation: "training_sessions"
      referencedColumns: ["id"]
    }
                  ]
                },"session_summaries": {
                  Row: {
                    "achievements": string | null,"coach_id": string,"created_at": string,"id": string,"improvements": string | null,"key_points": string | null,"next_session_prep": string | null,"objectives": string | null,"player_feedback": string | null,"player_id": string,"publication_status": string,"published_at": string | null,"recommended_exercises": string | null,"session_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "achievements"?: string | null,"coach_id": string,"created_at"?: string,"id"?: string,"improvements"?: string | null,"key_points"?: string | null,"next_session_prep"?: string | null,"objectives"?: string | null,"player_feedback"?: string | null,"player_id": string,"publication_status"?: string,"published_at"?: string | null,"recommended_exercises"?: string | null,"session_id": string,"updated_at"?: string
                  }
                  Update: {
                    "achievements"?: string | null,"coach_id"?: string,"created_at"?: string,"id"?: string,"improvements"?: string | null,"key_points"?: string | null,"next_session_prep"?: string | null,"objectives"?: string | null,"player_feedback"?: string | null,"player_id"?: string,"publication_status"?: string,"published_at"?: string | null,"recommended_exercises"?: string | null,"session_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "session_summaries_coach_id_fkey"
      columns: ["coach_id"]
isOneToOne: false
      referencedRelation: "coaches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "session_summaries_player_id_fkey"
      columns: ["player_id"]
isOneToOne: false
      referencedRelation: "players"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "session_summaries_session_id_fkey"
      columns: ["session_id"]
isOneToOne: true
      referencedRelation: "training_sessions"
      referencedColumns: ["id"]
    }
                  ]
                },"session_topics": {
                  Row: {
                    "session_id": string,"topic_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "session_id": string,"topic_id": string
                  }
                  Update: {
                    "session_id"?: string,"topic_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "session_topics_session_id_fkey"
      columns: ["session_id"]
isOneToOne: false
      referencedRelation: "training_sessions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "session_topics_topic_id_fkey"
      columns: ["topic_id"]
isOneToOne: false
      referencedRelation: "learning_topics"
      referencedColumns: ["id"]
    }
                  ]
                },"training_locations": {
                  Row: {
                    "active": boolean,"address": string | null,"coach_id": string,"created_at": string,"id": string,"is_default": boolean,"name": string,"notes": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"address"?: string | null,"coach_id": string,"created_at"?: string,"id"?: string,"is_default"?: boolean,"name": string,"notes"?: string | null
                  }
                  Update: {
                    "active"?: boolean,"address"?: string | null,"coach_id"?: string,"created_at"?: string,"id"?: string,"is_default"?: boolean,"name"?: string,"notes"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "training_locations_coach_id_fkey"
      columns: ["coach_id"]
isOneToOne: false
      referencedRelation: "coaches"
      referencedColumns: ["id"]
    }
                  ]
                },"training_programs": {
                  Row: {
                    "coach_id": string,"created_at": string,"description": string | null,"goals": (string)[],"id": string,"player_id": string,"progress": number,"recommendations": string | null,"start_date": string,"status": string,"target_date": string | null,"title": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "coach_id": string,"created_at"?: string,"description"?: string | null,"goals"?: (string)[],"id"?: string,"player_id": string,"progress"?: number,"recommendations"?: string | null,"start_date"?: string,"status"?: string,"target_date"?: string | null,"title": string,"updated_at"?: string
                  }
                  Update: {
                    "coach_id"?: string,"created_at"?: string,"description"?: string | null,"goals"?: (string)[],"id"?: string,"player_id"?: string,"progress"?: number,"recommendations"?: string | null,"start_date"?: string,"status"?: string,"target_date"?: string | null,"title"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "training_programs_coach_id_fkey"
      columns: ["coach_id"]
isOneToOne: false
      referencedRelation: "coaches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "training_programs_player_id_fkey"
      columns: ["player_id"]
isOneToOne: false
      referencedRelation: "players"
      referencedColumns: ["id"]
    }
                  ]
                },"training_sessions": {
                  Row: {
                    "canceled_at": string | null,"canceled_by": string | null,"cancellation_reason": string | null,"coach_id": string,"completed_at": string | null,"created_at": string,"created_by": string | null,"credit_state": string,"end_time": string,"external_event_id": string | null,"id": string,"idempotency_key": string | null,"location_id": string | null,"plan": string | null,"player_id": string,"player_package_id": string | null,"start_time": string,"status": string,"training_type": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "canceled_at"?: string | null,"canceled_by"?: string | null,"cancellation_reason"?: string | null,"coach_id": string,"completed_at"?: string | null,"created_at"?: string,"created_by"?: string | null,"credit_state"?: string,"end_time": string,"external_event_id"?: string | null,"id"?: string,"idempotency_key"?: string | null,"location_id"?: string | null,"plan"?: string | null,"player_id": string,"player_package_id"?: string | null,"start_time": string,"status"?: string,"training_type"?: string,"updated_at"?: string
                  }
                  Update: {
                    "canceled_at"?: string | null,"canceled_by"?: string | null,"cancellation_reason"?: string | null,"coach_id"?: string,"completed_at"?: string | null,"created_at"?: string,"created_by"?: string | null,"credit_state"?: string,"end_time"?: string,"external_event_id"?: string | null,"id"?: string,"idempotency_key"?: string | null,"location_id"?: string | null,"plan"?: string | null,"player_id"?: string,"player_package_id"?: string | null,"start_time"?: string,"status"?: string,"training_type"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "training_sessions_canceled_by_fkey"
      columns: ["canceled_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "training_sessions_coach_id_fkey"
      columns: ["coach_id"]
isOneToOne: false
      referencedRelation: "coaches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "training_sessions_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "training_sessions_location_id_fkey"
      columns: ["location_id"]
isOneToOne: false
      referencedRelation: "training_locations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "training_sessions_player_id_fkey"
      columns: ["player_id"]
isOneToOne: false
      referencedRelation: "players"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "training_sessions_player_package_id_fkey"
      columns: ["player_package_id"]
isOneToOne: false
      referencedRelation: "player_packages"
      referencedColumns: ["id"]
    }
                  ]
                },"waiting_list": {
                  Row: {
                    "coach_id": string,"created_at": string,"id": string,"last_notified_at": string | null,"notes": string | null,"player_id": string,"preferred_days": (number)[],"preferred_time_end": string | null,"preferred_time_start": string | null,"status": string
                  }
                  ComputedFields: never
                  Insert: {
                    "coach_id": string,"created_at"?: string,"id"?: string,"last_notified_at"?: string | null,"notes"?: string | null,"player_id": string,"preferred_days"?: (number)[],"preferred_time_end"?: string | null,"preferred_time_start"?: string | null,"status"?: string
                  }
                  Update: {
                    "coach_id"?: string,"created_at"?: string,"id"?: string,"last_notified_at"?: string | null,"notes"?: string | null,"player_id"?: string,"preferred_days"?: (number)[],"preferred_time_end"?: string | null,"preferred_time_start"?: string | null,"status"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "waiting_list_coach_id_fkey"
      columns: ["coach_id"]
isOneToOne: false
      referencedRelation: "coaches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "waiting_list_player_id_fkey"
      columns: ["player_id"]
isOneToOne: false
      referencedRelation: "players"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "adjust_package_credits":
{ Args: { "p_delta": number,"p_package_id": string,"p_reason": string }; Returns: number
                           },
"assign_package":
{ Args: { "p_amount"?: number,"p_idempotency_key"?: string,"p_mark_paid"?: boolean,"p_method"?: string,"p_notes"?: string,"p_player_id": string,"p_template_id": string }; Returns: string
                           },
"book_session":
{ Args: { "p_end_time"?: string,"p_idempotency_key"?: string,"p_location_id"?: string,"p_plan"?: string,"p_player_id"?: string,"p_start_time": string }; Returns: string
                           },
"cancel_package":
{ Args: { "p_package_id": string,"p_reason": string }; Returns: undefined
                           },
"cancel_session":
{ Args: { "p_charge"?: boolean,"p_reason"?: string,"p_session_id": string }; Returns: string
                           },
"complete_session":
{ Args: { "p_session_id": string }; Returns: string
                           },
"confirm_manual_payment":
{ Args: { "p_method"?: string,"p_payment_id": string }; Returns: boolean
                           },
"extend_package":
{ Args: { "p_new_expiry": string,"p_package_id": string,"p_reason": string }; Returns: string
                           },
"get_available_slots":
{ Args: { "p_from": string,"p_to": string }; Returns: {
              "location_id": string,"slot_end": string,"slot_start": string
            }[]
                           },
"mark_content_progress":
{ Args: { "p_action": string,"p_content_id": string }; Returns: undefined
                           },
"mark_no_show":
{ Args: { "p_charge"?: boolean,"p_session_id": string }; Returns: string
                           },
"mark_payment_failed":
{ Args: { "p_payment_id": string,"p_provider_transaction_id"?: string }; Returns: boolean
                           },
"mark_payment_paid":
{ Args: { "p_amount": number,"p_payment_id": string,"p_provider_transaction_id": string }; Returns: boolean
                           },
"reopen_session":
{ Args: { "p_reason": string,"p_session_id": string }; Returns: string
                           },
"request_package_purchase":
{ Args: { "p_provider": string,"p_template_id": string }; Returns: string
                           },
"reschedule_session":
{ Args: { "p_location_id"?: string,"p_new_end"?: string,"p_new_start": string,"p_session_id": string }; Returns: string
                           },
"resolve_cancellation_request":
{ Args: { "p_charge": boolean,"p_session_id": string }; Returns: string
                           },
"run_maintenance":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"set_package_frozen":
{ Args: { "p_frozen": boolean,"p_package_id": string,"p_reason": string }; Returns: string
                           },
"update_my_player_profile":
{ Args: { "p_last_minute_opt_in"?: boolean,"p_phone"?: string,"p_promo_opt_in"?: boolean }; Returns: undefined
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "public": {
          Enums: {
            
          }
        }
} as const
