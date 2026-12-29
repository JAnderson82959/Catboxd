
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "animals": {
                  Row: {
                    "about": string,"created_at": string,"id": string,"looks": string,"name": string,"owner_id": string,"photo_path": string | null,"slug": string
                  }
                  ComputedFields: never
                  Insert: {
                    "about"?: string,"created_at"?: string,"id"?: string,"looks"?: string,"name": string,"owner_id": string,"photo_path"?: string | null,"slug": string
                  }
                  Update: {
                    "about"?: string,"created_at"?: string,"id"?: string,"looks"?: string,"name"?: string,"owner_id"?: string,"photo_path"?: string | null,"slug"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "animals_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"blocks": {
                  Row: {
                    "blocked_id": string,"blocker_id": string,"created_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "blocked_id": string,"blocker_id": string,"created_at"?: string
                  }
                  Update: {
                    "blocked_id"?: string,"blocker_id"?: string,"created_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "blocks_blocked_id_fkey"
      columns: ["blocked_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "blocks_blocker_id_fkey"
      columns: ["blocker_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"comments": {
                  Row: {
                    "body": string,"created_at": string,"id": string,"meeting_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body": string,"created_at"?: string,"id"?: string,"meeting_id": string,"user_id": string
                  }
                  Update: {
                    "body"?: string,"created_at"?: string,"id"?: string,"meeting_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "comments_meeting_id_fkey"
      columns: ["meeting_id"]
isOneToOne: false
      referencedRelation: "latest_ratings"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "comments_meeting_id_fkey"
      columns: ["meeting_id"]
isOneToOne: false
      referencedRelation: "meetings"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "comments_meeting_id_fkey"
      columns: ["meeting_id"]
isOneToOne: false
      referencedRelation: "notifications"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "comments_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"favorites": {
                  Row: {
                    "animal_id": string,"position": number,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "animal_id": string,"position": number,"user_id": string
                  }
                  Update: {
                    "animal_id"?: string,"position"?: number,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "favorites_animal_id_fkey"
      columns: ["animal_id"]
isOneToOne: false
      referencedRelation: "animal_cards"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "favorites_animal_id_fkey"
      columns: ["animal_id"]
isOneToOne: false
      referencedRelation: "animals"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "favorites_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"follows": {
                  Row: {
                    "created_at": string,"followed_id": string,"follower_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"followed_id": string,"follower_id": string
                  }
                  Update: {
                    "created_at"?: string,"followed_id"?: string,"follower_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "follows_followed_id_fkey"
      columns: ["followed_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "follows_follower_id_fkey"
      columns: ["follower_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"gallery_photos": {
                  Row: {
                    "animal_id": string,"created_at": string,"id": string,"meeting_id": string | null,"photo_path": string | null,"position": number
                  }
                  ComputedFields: never
                  Insert: {
                    "animal_id": string,"created_at"?: string,"id"?: string,"meeting_id"?: string | null,"photo_path"?: string | null,"position"?: number
                  }
                  Update: {
                    "animal_id"?: string,"created_at"?: string,"id"?: string,"meeting_id"?: string | null,"photo_path"?: string | null,"position"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "gallery_photos_animal_id_fkey"
      columns: ["animal_id"]
isOneToOne: false
      referencedRelation: "animal_cards"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "gallery_photos_animal_id_fkey"
      columns: ["animal_id"]
isOneToOne: false
      referencedRelation: "animals"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "gallery_photos_meeting_id_fkey"
      columns: ["meeting_id"]
isOneToOne: true
      referencedRelation: "latest_ratings"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "gallery_photos_meeting_id_fkey"
      columns: ["meeting_id"]
isOneToOne: true
      referencedRelation: "meetings"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "gallery_photos_meeting_id_fkey"
      columns: ["meeting_id"]
isOneToOne: true
      referencedRelation: "notifications"
      referencedColumns: ["id"]
    }
                  ]
                },"likes": {
                  Row: {
                    "created_at": string,"meeting_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"meeting_id": string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"meeting_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "likes_meeting_id_fkey"
      columns: ["meeting_id"]
isOneToOne: false
      referencedRelation: "latest_ratings"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "likes_meeting_id_fkey"
      columns: ["meeting_id"]
isOneToOne: false
      referencedRelation: "meetings"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "likes_meeting_id_fkey"
      columns: ["meeting_id"]
isOneToOne: false
      referencedRelation: "notifications"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "likes_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"meetings": {
                  Row: {
                    "animal_id": string,"created_at": string,"gallery_ok": boolean,"id": string,"is_review": boolean,"met_on": string,"photo_path": string | null,"rating": number,"review": string,"tags": (string)[],"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "animal_id": string,"created_at"?: string,"gallery_ok"?: boolean,"id"?: string,"is_review"?: never,"met_on": string,"photo_path"?: string | null,"rating": number,"review"?: string,"tags"?: (string)[],"user_id": string
                  }
                  Update: {
                    "animal_id"?: string,"created_at"?: string,"gallery_ok"?: boolean,"id"?: string,"is_review"?: never,"met_on"?: string,"photo_path"?: string | null,"rating"?: number,"review"?: string,"tags"?: (string)[],"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "meetings_animal_id_fkey"
      columns: ["animal_id"]
isOneToOne: false
      referencedRelation: "animal_cards"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "meetings_animal_id_fkey"
      columns: ["animal_id"]
isOneToOne: false
      referencedRelation: "animals"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "meetings_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"notification_settings": {
                  Row: {
                    "email_since": string | null,"seen_at": string,"token": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "email_since"?: string | null,"seen_at"?: string,"token"?: string,"user_id": string
                  }
                  Update: {
                    "email_since"?: string | null,"seen_at"?: string,"token"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "notification_settings_user_id_fkey"
      columns: ["user_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"pet_emails": {
                  Row: {
                    "id": number,"request": number | null,"sent_at": string,"since": string,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: never,"request"?: number | null,"sent_at"?: string,"since": string,"user_id"?: string | null
                  }
                  Update: {
                    "id"?: never,"request"?: number | null,"sent_at"?: string,"since"?: string,"user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "pet_emails_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "bio": string,"created_at": string,"display_name": string,"id": string,"photo_path": string | null,"username": string
                  }
                  ComputedFields: never
                  Insert: {
                    "bio"?: string,"created_at"?: string,"display_name": string,"id": string,"photo_path"?: string | null,"username": string
                  }
                  Update: {
                    "bio"?: string,"created_at"?: string,"display_name"?: string,"id"?: string,"photo_path"?: string | null,"username"?: string
                  }
                  Relationships: [
                    
                  ]
                },"reports": {
                  Row: {
                    "about": string | null,"animal_id": string | null,"comment": string | null,"comment_id": string | null,"created_at": string,"email_request": number | null,"emailed_at": string | null,"id": string,"kind": string | null,"meeting_id": string | null,"pet": string | null,"profile_id": string | null,"reason": string,"reporter_id": string | null,"review": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "about"?: string | null,"animal_id"?: string | null,"comment"?: string | null,"comment_id"?: string | null,"created_at"?: string,"email_request"?: number | null,"emailed_at"?: string | null,"id"?: string,"kind"?: string | null,"meeting_id"?: string | null,"pet"?: string | null,"profile_id"?: string | null,"reason": string,"reporter_id"?: string | null,"review"?: string | null
                  }
                  Update: {
                    "about"?: string | null,"animal_id"?: string | null,"comment"?: string | null,"comment_id"?: string | null,"created_at"?: string,"email_request"?: number | null,"emailed_at"?: string | null,"id"?: string,"kind"?: string | null,"meeting_id"?: string | null,"pet"?: string | null,"profile_id"?: string | null,"reason"?: string,"reporter_id"?: string | null,"review"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "reports_animal_id_fkey"
      columns: ["animal_id"]
isOneToOne: false
      referencedRelation: "animal_cards"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reports_animal_id_fkey"
      columns: ["animal_id"]
isOneToOne: false
      referencedRelation: "animals"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reports_comment_id_fkey"
      columns: ["comment_id"]
isOneToOne: false
      referencedRelation: "comments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reports_comment_id_fkey"
      columns: ["comment_id"]
isOneToOne: false
      referencedRelation: "new_comments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reports_meeting_id_fkey"
      columns: ["meeting_id"]
isOneToOne: false
      referencedRelation: "latest_ratings"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reports_meeting_id_fkey"
      columns: ["meeting_id"]
isOneToOne: false
      referencedRelation: "meetings"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reports_meeting_id_fkey"
      columns: ["meeting_id"]
isOneToOne: false
      referencedRelation: "notifications"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reports_profile_id_fkey"
      columns: ["profile_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reports_reporter_id_fkey"
      columns: ["reporter_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            "animal_cards": {
                  Row: {
                    "about": string,"average": number | null,"id": string,"looks": string,"name": string,"owner_id": string,"people_this_week": number,"photo_path": string | null,"ratings": number,"slug": string
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "animals_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"latest_ratings": {
                  Row: {
                    "animal_id": string,"created_at": string,"id": string,"is_review": boolean,"met_on": string,"photo_path": string | null,"rating": number,"review": string,"tags": (string)[],"user_id": string
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "meetings_animal_id_fkey"
      columns: ["animal_id"]
isOneToOne: false
      referencedRelation: "animal_cards"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "meetings_animal_id_fkey"
      columns: ["animal_id"]
isOneToOne: false
      referencedRelation: "animals"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "meetings_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"new_comments": {
                  Row: {
                    "created_at": string,"id": string,"is_new": boolean | null,"meeting_id": string,"on_yours": boolean | null,"user_id": string
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "comments_meeting_id_fkey"
      columns: ["meeting_id"]
isOneToOne: false
      referencedRelation: "latest_ratings"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "comments_meeting_id_fkey"
      columns: ["meeting_id"]
isOneToOne: false
      referencedRelation: "meetings"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "comments_meeting_id_fkey"
      columns: ["meeting_id"]
isOneToOne: false
      referencedRelation: "notifications"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "comments_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"new_followers": {
                  Row: {
                    "created_at": string,"follower_id": string,"is_new": boolean | null
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "follows_follower_id_fkey"
      columns: ["follower_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"notifications": {
                  Row: {
                    "animal_id": string,"created_at": string,"id": string,"is_new": boolean | null,"is_review": boolean,"met_on": string,"rating": number,"review": string,"user_id": string
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "meetings_animal_id_fkey"
      columns: ["animal_id"]
isOneToOne: false
      referencedRelation: "animal_cards"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "meetings_animal_id_fkey"
      columns: ["animal_id"]
isOneToOne: false
      referencedRelation: "animals"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "meetings_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"rating_counts": {
                  Row: {
                    "animal_id": string,"people": number,"rating": number
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "meetings_animal_id_fkey"
      columns: ["animal_id"]
isOneToOne: false
      referencedRelation: "animal_cards"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "meetings_animal_id_fkey"
      columns: ["animal_id"]
isOneToOne: false
      referencedRelation: "animals"
      referencedColumns: ["id"]
    }
                  ]
                },"report_queue": {
                  Row: {
                    "about": string | null,"animal_id": string | null,"comment": string | null,"comment_id": string | null,"created_at": string,"deleted": boolean | null,"kind": string | null,"meeting_id": string | null,"pet": string | null,"profile_id": string | null,"reason": string,"report_id": string,"reported_by": string | null,"review": string | null
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "reports_animal_id_fkey"
      columns: ["animal_id"]
isOneToOne: false
      referencedRelation: "animal_cards"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reports_animal_id_fkey"
      columns: ["animal_id"]
isOneToOne: false
      referencedRelation: "animals"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reports_comment_id_fkey"
      columns: ["comment_id"]
isOneToOne: false
      referencedRelation: "comments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reports_comment_id_fkey"
      columns: ["comment_id"]
isOneToOne: false
      referencedRelation: "new_comments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reports_meeting_id_fkey"
      columns: ["meeting_id"]
isOneToOne: false
      referencedRelation: "latest_ratings"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reports_meeting_id_fkey"
      columns: ["meeting_id"]
isOneToOne: false
      referencedRelation: "meetings"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reports_meeting_id_fkey"
      columns: ["meeting_id"]
isOneToOne: false
      referencedRelation: "notifications"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reports_profile_id_fkey"
      columns: ["profile_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Functions: {
            "arrange_gallery":
{ Args: { "photos": (string)[] }; Returns: undefined
                           },
"can_upload_photo":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"delete_account":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"delete_old_reports":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"follower_count":
{ Args: { "person": string }; Returns: number
                           },
"following_count":
{ Args: { "person": string }; Returns: number
                           },
"is_blocked":
{ Args: { "other": string }; Returns: boolean
                           },
"mark_notifications_seen":
{ Args: { "until": string }; Returns: undefined
                           },
"my_blocks":
{ Args: Record<PropertyKey, never>; Returns: {
              "display_name": string,"id": string,"username": string
            }[]
                           },
"send_pet_emails":
{ Args: { "endpoint"?: string }; Returns: undefined
                           },
"send_report_email":
{ Args: { "endpoint"?: string }; Returns: undefined
                           },
"set_pet_emails":
{ Args: { "enabled": boolean }; Returns: undefined
                           },
"turn_off_pet_emails":
{ Args: { "link": string }; Returns: boolean
                           },
"valid_tags":
{ Args: { "tags": (string)[] }; Returns: boolean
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
