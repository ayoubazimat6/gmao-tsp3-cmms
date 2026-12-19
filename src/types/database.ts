
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "app_settings": {
                  Row: {
                    "description": string | null,"key": string,"updated_at": string,"updated_by": string | null,"value": NonNullable<Json>
                  }
                  ComputedFields: never
                  Insert: {
                    "description"?: string | null,"key": string,"updated_at"?: string,"updated_by"?: string | null,"value": NonNullable<Json>
                  }
                  Update: {
                    "description"?: string | null,"key"?: string,"updated_at"?: string,"updated_by"?: string | null,"value"?: NonNullable<Json>
                  }
                  Relationships: [
                    
                  ]
                },"attachments": {
                  Row: {
                    "archived_at": string | null,"bucket": string,"entity": string,"entity_id": string,"file_name": string,"id": string,"mime_type": string,"path": string,"size_bytes": number,"uploaded_at": string,"uploaded_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"bucket"?: string,"entity": string,"entity_id": string,"file_name": string,"id"?: string,"mime_type": string,"path": string,"size_bytes": number,"uploaded_at"?: string,"uploaded_by"?: string | null
                  }
                  Update: {
                    "archived_at"?: string | null,"bucket"?: string,"entity"?: string,"entity_id"?: string,"file_name"?: string,"id"?: string,"mime_type"?: string,"path"?: string,"size_bytes"?: number,"uploaded_at"?: string,"uploaded_by"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"audit_logs": {
                  Row: {
                    "action": string,"actor_id": string | null,"at": string,"comment": string | null,"entity": string,"entity_id": string | null,"id": string,"new_values": Json | null,"old_values": Json | null
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"actor_id"?: string | null,"at"?: string,"comment"?: string | null,"entity": string,"entity_id"?: string | null,"id"?: string,"new_values"?: Json | null,"old_values"?: Json | null
                  }
                  Update: {
                    "action"?: string,"actor_id"?: string | null,"at"?: string,"comment"?: string | null,"entity"?: string,"entity_id"?: string | null,"id"?: string,"new_values"?: Json | null,"old_values"?: Json | null
                  }
                  Relationships: [
                    
                  ]
                },"calibration_records": {
                  Row: {
                    "certificate_attachment_id": string | null,"created_at": string,"created_by": string | null,"equipment_id": string | null,"id": string,"instrument_tag": string,"max_error": number | null,"measured_quantity": string | null,"next_due_on": string | null,"performed_by": string | null,"performed_on": string | null,"periodicity_months": number | null,"range_text": string | null,"result": string | null,"source_ref": string | null,"source_system": string | null,"standard_used": string | null,"tolerance_documented": string | null,"tolerance_source": string | null,"unit": string | null,"updated_at": string,"updated_by": string | null,"values_after": Json | null,"values_before": Json | null,"version": number,"work_order_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "certificate_attachment_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"equipment_id"?: string | null,"id"?: string,"instrument_tag": string,"max_error"?: number | null,"measured_quantity"?: string | null,"next_due_on"?: string | null,"performed_by"?: string | null,"performed_on"?: string | null,"periodicity_months"?: number | null,"range_text"?: string | null,"result"?: string | null,"source_ref"?: string | null,"source_system"?: string | null,"standard_used"?: string | null,"tolerance_documented"?: string | null,"tolerance_source"?: string | null,"unit"?: string | null,"updated_at"?: string,"updated_by"?: string | null,"values_after"?: Json | null,"values_before"?: Json | null,"version"?: number,"work_order_id"?: string | null
                  }
                  Update: {
                    "certificate_attachment_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"equipment_id"?: string | null,"id"?: string,"instrument_tag"?: string,"max_error"?: number | null,"measured_quantity"?: string | null,"next_due_on"?: string | null,"performed_by"?: string | null,"performed_on"?: string | null,"periodicity_months"?: number | null,"range_text"?: string | null,"result"?: string | null,"source_ref"?: string | null,"source_system"?: string | null,"standard_used"?: string | null,"tolerance_documented"?: string | null,"tolerance_source"?: string | null,"unit"?: string | null,"updated_at"?: string,"updated_by"?: string | null,"values_after"?: Json | null,"values_before"?: Json | null,"version"?: number,"work_order_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "calibration_records_equipment_id_fkey"
      columns: ["equipment_id"]
isOneToOne: false
      referencedRelation: "equipment"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "calibration_records_work_order_id_fkey"
      columns: ["work_order_id"]
isOneToOne: false
      referencedRelation: "work_orders"
      referencedColumns: ["id"]
    }
                  ]
                },"certifications": {
                  Row: {
                    "created_at": string,"created_by": string | null,"expires_on": string | null,"id": string,"issued_on": string | null,"name": string,"reference": string | null,"skill_id": string | null,"source": string | null,"staff_id": string,"verified_at": string | null,"verified_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"expires_on"?: string | null,"id"?: string,"issued_on"?: string | null,"name": string,"reference"?: string | null,"skill_id"?: string | null,"source"?: string | null,"staff_id": string,"verified_at"?: string | null,"verified_by"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"expires_on"?: string | null,"id"?: string,"issued_on"?: string | null,"name"?: string,"reference"?: string | null,"skill_id"?: string | null,"source"?: string | null,"staff_id"?: string,"verified_at"?: string | null,"verified_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "certifications_skill_id_fkey"
      columns: ["skill_id"]
isOneToOne: false
      referencedRelation: "skills"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "certifications_staff_id_fkey"
      columns: ["staff_id"]
isOneToOne: false
      referencedRelation: "staff"
      referencedColumns: ["id"]
    }
                  ]
                },"equipment": {
                  Row: {
                    "archive_reason": string | null,"archived_at": string | null,"archived_by": string | null,"commissioning_date": string | null,"created_at": string,"created_by": string | null,"criticality": string | null,"criticality_source": string | null,"data_quality": NonNullable<Json>,"electrical_room": string | null,"equipment_class": string | null,"family_code": string | null,"family_label": string | null,"id": string,"imported_at": string | null,"location_desc": string | null,"location_id": string | null,"manufacturer": string | null,"mcc": string | null,"model": string | null,"name_en": string | null,"name_fr": string | null,"parent_id": string | null,"power_kw": number | null,"serial_number": string | null,"site_id": string,"source_ref": string | null,"source_system": string | null,"specialty": string | null,"status": Database["public"]['Enums']["equipment_status"],"tag": string,"tag_norm": string | null,"tag_original": string | null,"tech_data": NonNullable<Json>,"updated_at": string,"updated_by": string | null,"version": number,"voltage": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "archive_reason"?: string | null,"archived_at"?: string | null,"archived_by"?: string | null,"commissioning_date"?: string | null,"created_at"?: string,"created_by"?: string | null,"criticality"?: string | null,"criticality_source"?: string | null,"data_quality"?: NonNullable<Json>,"electrical_room"?: string | null,"equipment_class"?: string | null,"family_code"?: string | null,"family_label"?: string | null,"id"?: string,"imported_at"?: string | null,"location_desc"?: string | null,"location_id"?: string | null,"manufacturer"?: string | null,"mcc"?: string | null,"model"?: string | null,"name_en"?: string | null,"name_fr"?: string | null,"parent_id"?: string | null,"power_kw"?: number | null,"serial_number"?: string | null,"site_id": string,"source_ref"?: string | null,"source_system"?: string | null,"specialty"?: string | null,"status"?: Database["public"]['Enums']["equipment_status"],"tag": string,"tag_norm"?: never,"tag_original"?: string | null,"tech_data"?: NonNullable<Json>,"updated_at"?: string,"updated_by"?: string | null,"version"?: number,"voltage"?: string | null
                  }
                  Update: {
                    "archive_reason"?: string | null,"archived_at"?: string | null,"archived_by"?: string | null,"commissioning_date"?: string | null,"created_at"?: string,"created_by"?: string | null,"criticality"?: string | null,"criticality_source"?: string | null,"data_quality"?: NonNullable<Json>,"electrical_room"?: string | null,"equipment_class"?: string | null,"family_code"?: string | null,"family_label"?: string | null,"id"?: string,"imported_at"?: string | null,"location_desc"?: string | null,"location_id"?: string | null,"manufacturer"?: string | null,"mcc"?: string | null,"model"?: string | null,"name_en"?: string | null,"name_fr"?: string | null,"parent_id"?: string | null,"power_kw"?: number | null,"serial_number"?: string | null,"site_id"?: string,"source_ref"?: string | null,"source_system"?: string | null,"specialty"?: string | null,"status"?: Database["public"]['Enums']["equipment_status"],"tag"?: string,"tag_norm"?: never,"tag_original"?: string | null,"tech_data"?: NonNullable<Json>,"updated_at"?: string,"updated_by"?: string | null,"version"?: number,"voltage"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "equipment_location_id_fkey"
      columns: ["location_id"]
isOneToOne: false
      referencedRelation: "locations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "equipment_parent_id_fkey"
      columns: ["parent_id"]
isOneToOne: false
      referencedRelation: "equipment"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "equipment_site_id_fkey"
      columns: ["site_id"]
isOneToOne: false
      referencedRelation: "sites"
      referencedColumns: ["id"]
    }
                  ]
                },"equipment_aliases": {
                  Row: {
                    "alias": string,"alias_norm": string | null,"created_at": string,"created_by": string | null,"equipment_id": string,"id": string,"source": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "alias": string,"alias_norm"?: never,"created_at"?: string,"created_by"?: string | null,"equipment_id": string,"id"?: string,"source"?: string | null
                  }
                  Update: {
                    "alias"?: string,"alias_norm"?: never,"created_at"?: string,"created_by"?: string | null,"equipment_id"?: string,"id"?: string,"source"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "equipment_aliases_equipment_id_fkey"
      columns: ["equipment_id"]
isOneToOne: false
      referencedRelation: "equipment"
      referencedColumns: ["id"]
    }
                  ]
                },"equipment_relations": {
                  Row: {
                    "archived_at": string | null,"created_at": string,"created_by": string | null,"from_id": string,"id": string,"note": string | null,"relation": Database["public"]['Enums']["relation_type"],"source": string,"to_id": string,"validated_at": string | null,"validated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"created_at"?: string,"created_by"?: string | null,"from_id": string,"id"?: string,"note"?: string | null,"relation": Database["public"]['Enums']["relation_type"],"source": string,"to_id": string,"validated_at"?: string | null,"validated_by"?: string | null
                  }
                  Update: {
                    "archived_at"?: string | null,"created_at"?: string,"created_by"?: string | null,"from_id"?: string,"id"?: string,"note"?: string | null,"relation"?: Database["public"]['Enums']["relation_type"],"source"?: string,"to_id"?: string,"validated_at"?: string | null,"validated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "equipment_relations_from_id_fkey"
      columns: ["from_id"]
isOneToOne: false
      referencedRelation: "equipment"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "equipment_relations_to_id_fkey"
      columns: ["to_id"]
isOneToOne: false
      referencedRelation: "equipment"
      referencedColumns: ["id"]
    }
                  ]
                },"import_issues": {
                  Row: {
                    "code": string,"id": string,"import_id": string,"message": string,"resolved": boolean,"row_number": number | null,"severity": string,"sheet": string | null,"source_ref": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "code": string,"id"?: string,"import_id": string,"message": string,"resolved"?: boolean,"row_number"?: number | null,"severity": string,"sheet"?: string | null,"source_ref"?: string | null
                  }
                  Update: {
                    "code"?: string,"id"?: string,"import_id"?: string,"message"?: string,"resolved"?: boolean,"row_number"?: number | null,"severity"?: string,"sheet"?: string | null,"source_ref"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "import_issues_import_id_fkey"
      columns: ["import_id"]
isOneToOne: false
      referencedRelation: "imports"
      referencedColumns: ["id"]
    }
                  ]
                },"import_rows": {
                  Row: {
                    "data": Json | null,"decision": string | null,"id": string,"import_id": string,"row_number": number | null,"sheet": string | null,"source_ref": string | null,"target_id": string | null,"target_table": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "data"?: Json | null,"decision"?: string | null,"id"?: string,"import_id": string,"row_number"?: number | null,"sheet"?: string | null,"source_ref"?: string | null,"target_id"?: string | null,"target_table"?: string | null
                  }
                  Update: {
                    "data"?: Json | null,"decision"?: string | null,"id"?: string,"import_id"?: string,"row_number"?: number | null,"sheet"?: string | null,"source_ref"?: string | null,"target_id"?: string | null,"target_table"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "import_rows_import_id_fkey"
      columns: ["import_id"]
isOneToOne: false
      referencedRelation: "imports"
      referencedColumns: ["id"]
    }
                  ]
                },"imports": {
                  Row: {
                    "dry_run": boolean,"file_name": string,"file_sha256": string,"finished_at": string | null,"id": string,"kind": string,"started_at": string,"started_by": string | null,"status": string,"summary": Json | null
                  }
                  ComputedFields: never
                  Insert: {
                    "dry_run"?: boolean,"file_name": string,"file_sha256": string,"finished_at"?: string | null,"id"?: string,"kind": string,"started_at"?: string,"started_by"?: string | null,"status"?: string,"summary"?: Json | null
                  }
                  Update: {
                    "dry_run"?: boolean,"file_name"?: string,"file_sha256"?: string,"finished_at"?: string | null,"id"?: string,"kind"?: string,"started_at"?: string,"started_by"?: string | null,"status"?: string,"summary"?: Json | null
                  }
                  Relationships: [
                    
                  ]
                },"inventory_item_equipment": {
                  Row: {
                    "equipment_id": string,"item_id": string,"source": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "equipment_id": string,"item_id": string,"source"?: string | null
                  }
                  Update: {
                    "equipment_id"?: string,"item_id"?: string,"source"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "inventory_item_equipment_equipment_id_fkey"
      columns: ["equipment_id"]
isOneToOne: false
      referencedRelation: "equipment"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "inventory_item_equipment_item_id_fkey"
      columns: ["item_id"]
isOneToOne: false
      referencedRelation: "inventory_items"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "inventory_item_equipment_item_id_fkey"
      columns: ["item_id"]
isOneToOne: false
      referencedRelation: "v_stock_available"
      referencedColumns: ["item_id"]
    }
                  ]
                },"inventory_items": {
                  Row: {
                    "archived_at": string | null,"archived_by": string | null,"category": string | null,"code": string,"created_at": string,"created_by": string | null,"default_location_id": string | null,"id": string,"is_critical": boolean,"lead_time_days": number | null,"manufacturer": string | null,"manufacturer_ref": string | null,"max_qty": number | null,"min_qty": number | null,"name": string,"notes": string | null,"reorder_point": number | null,"source_ref": string | null,"source_system": string | null,"unit": string,"unit_price": number | null,"updated_at": string,"updated_by": string | null,"version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"archived_by"?: string | null,"category"?: string | null,"code": string,"created_at"?: string,"created_by"?: string | null,"default_location_id"?: string | null,"id"?: string,"is_critical"?: boolean,"lead_time_days"?: number | null,"manufacturer"?: string | null,"manufacturer_ref"?: string | null,"max_qty"?: number | null,"min_qty"?: number | null,"name": string,"notes"?: string | null,"reorder_point"?: number | null,"source_ref"?: string | null,"source_system"?: string | null,"unit"?: string,"unit_price"?: number | null,"updated_at"?: string,"updated_by"?: string | null,"version"?: number
                  }
                  Update: {
                    "archived_at"?: string | null,"archived_by"?: string | null,"category"?: string | null,"code"?: string,"created_at"?: string,"created_by"?: string | null,"default_location_id"?: string | null,"id"?: string,"is_critical"?: boolean,"lead_time_days"?: number | null,"manufacturer"?: string | null,"manufacturer_ref"?: string | null,"max_qty"?: number | null,"min_qty"?: number | null,"name"?: string,"notes"?: string | null,"reorder_point"?: number | null,"source_ref"?: string | null,"source_system"?: string | null,"unit"?: string,"unit_price"?: number | null,"updated_at"?: string,"updated_by"?: string | null,"version"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "inventory_items_default_location_id_fkey"
      columns: ["default_location_id"]
isOneToOne: false
      referencedRelation: "stock_locations"
      referencedColumns: ["id"]
    }
                  ]
                },"locations": {
                  Row: {
                    "archive_reason": string | null,"archived_at": string | null,"archived_by": string | null,"code": string,"created_at": string,"created_by": string | null,"description": string | null,"id": string,"level": Database["public"]['Enums']["location_level"],"name": string,"parent_id": string | null,"site_id": string,"source_ref": string | null,"source_system": string | null,"updated_at": string,"updated_by": string | null,"version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "archive_reason"?: string | null,"archived_at"?: string | null,"archived_by"?: string | null,"code": string,"created_at"?: string,"created_by"?: string | null,"description"?: string | null,"id"?: string,"level": Database["public"]['Enums']["location_level"],"name": string,"parent_id"?: string | null,"site_id": string,"source_ref"?: string | null,"source_system"?: string | null,"updated_at"?: string,"updated_by"?: string | null,"version"?: number
                  }
                  Update: {
                    "archive_reason"?: string | null,"archived_at"?: string | null,"archived_by"?: string | null,"code"?: string,"created_at"?: string,"created_by"?: string | null,"description"?: string | null,"id"?: string,"level"?: Database["public"]['Enums']["location_level"],"name"?: string,"parent_id"?: string | null,"site_id"?: string,"source_ref"?: string | null,"source_system"?: string | null,"updated_at"?: string,"updated_by"?: string | null,"version"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "locations_parent_id_fkey"
      columns: ["parent_id"]
isOneToOne: false
      referencedRelation: "locations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "locations_site_id_fkey"
      columns: ["site_id"]
isOneToOne: false
      referencedRelation: "sites"
      referencedColumns: ["id"]
    }
                  ]
                },"maintenance_history": {
                  Row: {
                    "description": string | null,"equipment_id": string | null,"equipment_text": string | null,"followup": string | null,"id": string,"imported_at": string,"performed_on": string | null,"prepared_by": string | null,"report_ref": string | null,"shift": string | null,"source_ref": string,"source_system": string,"status": string | null,"supervisor": string | null,"work_type": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "description"?: string | null,"equipment_id"?: string | null,"equipment_text"?: string | null,"followup"?: string | null,"id"?: string,"imported_at"?: string,"performed_on"?: string | null,"prepared_by"?: string | null,"report_ref"?: string | null,"shift"?: string | null,"source_ref": string,"source_system": string,"status"?: string | null,"supervisor"?: string | null,"work_type"?: string | null
                  }
                  Update: {
                    "description"?: string | null,"equipment_id"?: string | null,"equipment_text"?: string | null,"followup"?: string | null,"id"?: string,"imported_at"?: string,"performed_on"?: string | null,"prepared_by"?: string | null,"report_ref"?: string | null,"shift"?: string | null,"source_ref"?: string,"source_system"?: string,"status"?: string | null,"supervisor"?: string | null,"work_type"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "maintenance_history_equipment_id_fkey"
      columns: ["equipment_id"]
isOneToOne: false
      referencedRelation: "equipment"
      referencedColumns: ["id"]
    }
                  ]
                },"notification_preferences": {
                  Row: {
                    "email": boolean,"in_app": boolean,"profile_id": string,"type": string
                  }
                  ComputedFields: never
                  Insert: {
                    "email"?: boolean,"in_app"?: boolean,"profile_id": string,"type": string
                  }
                  Update: {
                    "email"?: boolean,"in_app"?: boolean,"profile_id"?: string,"type"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "notification_preferences_profile_id_fkey"
      columns: ["profile_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"notifications": {
                  Row: {
                    "body": string | null,"created_at": string,"dedupe_key": string | null,"entity": string | null,"entity_id": string | null,"id": string,"link": string | null,"priority": string,"read_at": string | null,"recipient_id": string,"title": string,"type": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body"?: string | null,"created_at"?: string,"dedupe_key"?: string | null,"entity"?: string | null,"entity_id"?: string | null,"id"?: string,"link"?: string | null,"priority"?: string,"read_at"?: string | null,"recipient_id": string,"title": string,"type": string
                  }
                  Update: {
                    "body"?: string | null,"created_at"?: string,"dedupe_key"?: string | null,"entity"?: string | null,"entity_id"?: string | null,"id"?: string,"link"?: string | null,"priority"?: string,"read_at"?: string | null,"recipient_id"?: string,"title"?: string,"type"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "notifications_recipient_id_fkey"
      columns: ["recipient_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"permissions": {
                  Row: {
                    "action": string,"code": string,"label": string,"module": string
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"code": string,"label": string,"module": string
                  }
                  Update: {
                    "action"?: string,"code"?: string,"label"?: string,"module"?: string
                  }
                  Relationships: [
                    
                  ]
                },"plan_items": {
                  Row: {
                    "created_at": string,"created_by": string | null,"day_index": number,"id": string,"notes": string | null,"plan_id": string,"planned_hours": number | null,"slot": Database["public"]['Enums']["slot_code"],"sort": number,"team_id": string | null,"updated_at": string,"updated_by": string | null,"version": number,"work_order_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"day_index": number,"id"?: string,"notes"?: string | null,"plan_id": string,"planned_hours"?: number | null,"slot"?: Database["public"]['Enums']["slot_code"],"sort"?: number,"team_id"?: string | null,"updated_at"?: string,"updated_by"?: string | null,"version"?: number,"work_order_id": string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"day_index"?: number,"id"?: string,"notes"?: string | null,"plan_id"?: string,"planned_hours"?: number | null,"slot"?: Database["public"]['Enums']["slot_code"],"sort"?: number,"team_id"?: string | null,"updated_at"?: string,"updated_by"?: string | null,"version"?: number,"work_order_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "plan_items_plan_id_fkey"
      columns: ["plan_id"]
isOneToOne: false
      referencedRelation: "weekly_plans"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "plan_items_team_id_fkey"
      columns: ["team_id"]
isOneToOne: false
      referencedRelation: "teams"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "plan_items_work_order_id_fkey"
      columns: ["work_order_id"]
isOneToOne: false
      referencedRelation: "work_orders"
      referencedColumns: ["id"]
    }
                  ]
                },"plan_recipients": {
                  Row: {
                    "first_viewed_at": string | null,"id": string,"items_count": number,"notified_at": string | null,"plan_version_id": string,"profile_id": string | null,"staff_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "first_viewed_at"?: string | null,"id"?: string,"items_count"?: number,"notified_at"?: string | null,"plan_version_id": string,"profile_id"?: string | null,"staff_id": string
                  }
                  Update: {
                    "first_viewed_at"?: string | null,"id"?: string,"items_count"?: number,"notified_at"?: string | null,"plan_version_id"?: string,"profile_id"?: string | null,"staff_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "plan_recipients_plan_version_id_fkey"
      columns: ["plan_version_id"]
isOneToOne: false
      referencedRelation: "plan_versions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "plan_recipients_profile_id_fkey"
      columns: ["profile_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "plan_recipients_staff_id_fkey"
      columns: ["staff_id"]
isOneToOne: false
      referencedRelation: "staff"
      referencedColumns: ["id"]
    }
                  ]
                },"plan_versions": {
                  Row: {
                    "check_result": Json | null,"id": string,"plan_id": string,"published_at": string,"published_by": string | null,"snapshot": NonNullable<Json>,"superseded_at": string | null,"version_no": number
                  }
                  ComputedFields: never
                  Insert: {
                    "check_result"?: Json | null,"id"?: string,"plan_id": string,"published_at"?: string,"published_by"?: string | null,"snapshot": NonNullable<Json>,"superseded_at"?: string | null,"version_no": number
                  }
                  Update: {
                    "check_result"?: Json | null,"id"?: string,"plan_id"?: string,"published_at"?: string,"published_by"?: string | null,"snapshot"?: NonNullable<Json>,"superseded_at"?: string | null,"version_no"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "plan_versions_plan_id_fkey"
      columns: ["plan_id"]
isOneToOne: false
      referencedRelation: "weekly_plans"
      referencedColumns: ["id"]
    }
                  ]
                },"pm_plans": {
                  Row: {
                    "active": boolean,"archived_at": string | null,"content_status": string,"created_at": string,"created_by": string | null,"equipment_family": string | null,"equipment_id": string | null,"estimated_duration_h": number | null,"hour_interval": number | null,"id": string,"interval_days": number | null,"last_done_on": string | null,"location_id": string | null,"loto_required": boolean,"next_due_on": string | null,"periodicity_type": string,"source_ref": string | null,"source_system": string | null,"specialty": string | null,"template_id": string | null,"title": string,"updated_at": string,"updated_by": string | null,"version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"archived_at"?: string | null,"content_status"?: string,"created_at"?: string,"created_by"?: string | null,"equipment_family"?: string | null,"equipment_id"?: string | null,"estimated_duration_h"?: number | null,"hour_interval"?: number | null,"id"?: string,"interval_days"?: number | null,"last_done_on"?: string | null,"location_id"?: string | null,"loto_required"?: boolean,"next_due_on"?: string | null,"periodicity_type": string,"source_ref"?: string | null,"source_system"?: string | null,"specialty"?: string | null,"template_id"?: string | null,"title": string,"updated_at"?: string,"updated_by"?: string | null,"version"?: number
                  }
                  Update: {
                    "active"?: boolean,"archived_at"?: string | null,"content_status"?: string,"created_at"?: string,"created_by"?: string | null,"equipment_family"?: string | null,"equipment_id"?: string | null,"estimated_duration_h"?: number | null,"hour_interval"?: number | null,"id"?: string,"interval_days"?: number | null,"last_done_on"?: string | null,"location_id"?: string | null,"loto_required"?: boolean,"next_due_on"?: string | null,"periodicity_type"?: string,"source_ref"?: string | null,"source_system"?: string | null,"specialty"?: string | null,"template_id"?: string | null,"title"?: string,"updated_at"?: string,"updated_by"?: string | null,"version"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "pm_plans_equipment_id_fkey"
      columns: ["equipment_id"]
isOneToOne: false
      referencedRelation: "equipment"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "pm_plans_location_id_fkey"
      columns: ["location_id"]
isOneToOne: false
      referencedRelation: "locations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "pm_plans_template_id_fkey"
      columns: ["template_id"]
isOneToOne: false
      referencedRelation: "task_templates"
      referencedColumns: ["id"]
    }
                  ]
                },"pm_schedules": {
                  Row: {
                    "created_at": string,"due_on": string,"id": string,"pm_plan_id": string,"status": string,"work_order_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"due_on": string,"id"?: string,"pm_plan_id": string,"status"?: string,"work_order_id"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"due_on"?: string,"id"?: string,"pm_plan_id"?: string,"status"?: string,"work_order_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "pm_schedules_pm_plan_id_fkey"
      columns: ["pm_plan_id"]
isOneToOne: false
      referencedRelation: "pm_plans"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "pm_schedules_work_order_id_fkey"
      columns: ["work_order_id"]
isOneToOne: false
      referencedRelation: "work_orders"
      referencedColumns: ["id"]
    }
                  ]
                },"pm_tasks": {
                  Row: {
                    "description": string,"expected_result": string | null,"id": string,"pm_plan_id": string,"seq": number
                  }
                  ComputedFields: never
                  Insert: {
                    "description": string,"expected_result"?: string | null,"id"?: string,"pm_plan_id": string,"seq": number
                  }
                  Update: {
                    "description"?: string,"expected_result"?: string | null,"id"?: string,"pm_plan_id"?: string,"seq"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "pm_tasks_pm_plan_id_fkey"
      columns: ["pm_plan_id"]
isOneToOne: false
      referencedRelation: "pm_plans"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "created_at": string,"created_by": string | null,"deactivated_at": string | null,"deactivated_by": string | null,"email": string,"full_name": string,"id": string,"is_active": boolean,"last_seen_at": string | null,"updated_at": string,"updated_by": string | null,"version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"deactivated_at"?: string | null,"deactivated_by"?: string | null,"email": string,"full_name"?: string,"id": string,"is_active"?: boolean,"last_seen_at"?: string | null,"updated_at"?: string,"updated_by"?: string | null,"version"?: number
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"deactivated_at"?: string | null,"deactivated_by"?: string | null,"email"?: string,"full_name"?: string,"id"?: string,"is_active"?: boolean,"last_seen_at"?: string | null,"updated_at"?: string,"updated_by"?: string | null,"version"?: number
                  }
                  Relationships: [
                    
                  ]
                },"role_permissions": {
                  Row: {
                    "permission_code": string,"role_code": string
                  }
                  ComputedFields: never
                  Insert: {
                    "permission_code": string,"role_code": string
                  }
                  Update: {
                    "permission_code"?: string,"role_code"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "role_permissions_permission_code_fkey"
      columns: ["permission_code"]
isOneToOne: false
      referencedRelation: "permissions"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "role_permissions_role_code_fkey"
      columns: ["role_code"]
isOneToOne: false
      referencedRelation: "roles"
      referencedColumns: ["code"]
    }
                  ]
                },"roles": {
                  Row: {
                    "code": string,"description": string | null,"label": string,"sort": number
                  }
                  ComputedFields: never
                  Insert: {
                    "code": string,"description"?: string | null,"label": string,"sort"?: number
                  }
                  Update: {
                    "code"?: string,"description"?: string | null,"label"?: string,"sort"?: number
                  }
                  Relationships: [
                    
                  ]
                },"routine_blocks": {
                  Row: {
                    "active": boolean,"archived_at": string | null,"created_at": string,"created_by": string | null,"day_index": number,"default_staff_ids": (string)[],"explicit_tags": (string)[],"id": string,"kind": string,"location_id": string | null,"loto_required": boolean,"notes": string | null,"operations": (string)[],"periodicity": string | null,"planned_hours": number | null,"slot": Database["public"]['Enums']["slot_code"],"source_ref": string | null,"source_system": string | null,"specialty": string | null,"sub_location_ids": (string)[],"tag_pattern": string | null,"team_id": string | null,"title": string,"updated_at": string,"updated_by": string | null,"validator_staff_id": string | null,"version": number,"week_of": string | null,"zones_only": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"archived_at"?: string | null,"created_at"?: string,"created_by"?: string | null,"day_index": number,"default_staff_ids"?: (string)[],"explicit_tags"?: (string)[],"id"?: string,"kind"?: string,"location_id"?: string | null,"loto_required"?: boolean,"notes"?: string | null,"operations"?: (string)[],"periodicity"?: string | null,"planned_hours"?: number | null,"slot"?: Database["public"]['Enums']["slot_code"],"source_ref"?: string | null,"source_system"?: string | null,"specialty"?: string | null,"sub_location_ids"?: (string)[],"tag_pattern"?: string | null,"team_id"?: string | null,"title": string,"updated_at"?: string,"updated_by"?: string | null,"validator_staff_id"?: string | null,"version"?: number,"week_of"?: string | null,"zones_only"?: boolean
                  }
                  Update: {
                    "active"?: boolean,"archived_at"?: string | null,"created_at"?: string,"created_by"?: string | null,"day_index"?: number,"default_staff_ids"?: (string)[],"explicit_tags"?: (string)[],"id"?: string,"kind"?: string,"location_id"?: string | null,"loto_required"?: boolean,"notes"?: string | null,"operations"?: (string)[],"periodicity"?: string | null,"planned_hours"?: number | null,"slot"?: Database["public"]['Enums']["slot_code"],"source_ref"?: string | null,"source_system"?: string | null,"specialty"?: string | null,"sub_location_ids"?: (string)[],"tag_pattern"?: string | null,"team_id"?: string | null,"title"?: string,"updated_at"?: string,"updated_by"?: string | null,"validator_staff_id"?: string | null,"version"?: number,"week_of"?: string | null,"zones_only"?: boolean
                  }
                  Relationships: [
                    {
      foreignKeyName: "routine_blocks_location_id_fkey"
      columns: ["location_id"]
isOneToOne: false
      referencedRelation: "locations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "routine_blocks_team_id_fkey"
      columns: ["team_id"]
isOneToOne: false
      referencedRelation: "teams"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "routine_blocks_validator_staff_id_fkey"
      columns: ["validator_staff_id"]
isOneToOne: false
      referencedRelation: "staff"
      referencedColumns: ["id"]
    }
                  ]
                },"shutdown_campaigns": {
                  Row: {
                    "code": string | null,"created_at": string,"created_by": string | null,"exec_end": string | null,"exec_start": string | null,"id": string,"notes": string | null,"prep_end": string | null,"prep_start": string | null,"status": string,"title": string,"updated_at": string,"updated_by": string | null,"version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "code"?: string | null,"created_at"?: string,"created_by"?: string | null,"exec_end"?: string | null,"exec_start"?: string | null,"id"?: string,"notes"?: string | null,"prep_end"?: string | null,"prep_start"?: string | null,"status"?: string,"title": string,"updated_at"?: string,"updated_by"?: string | null,"version"?: number
                  }
                  Update: {
                    "code"?: string | null,"created_at"?: string,"created_by"?: string | null,"exec_end"?: string | null,"exec_start"?: string | null,"id"?: string,"notes"?: string | null,"prep_end"?: string | null,"prep_start"?: string | null,"status"?: string,"title"?: string,"updated_at"?: string,"updated_by"?: string | null,"version"?: number
                  }
                  Relationships: [
                    
                  ]
                },"shutdown_work_items": {
                  Row: {
                    "campaign_id": string,"created_at": string,"estimated_duration_h": number | null,"id": string,"item_type": string | null,"loto_required": boolean | null,"loto_status_note": string | null,"people": number | null,"prerequisites": string | null,"priority": string | null,"progress_pct": number | null,"source_ref": string | null,"source_system": string | null,"specialty": string | null,"specialty_status": string | null,"status": string | null,"title": string,"work_order_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "campaign_id": string,"created_at"?: string,"estimated_duration_h"?: number | null,"id"?: string,"item_type"?: string | null,"loto_required"?: boolean | null,"loto_status_note"?: string | null,"people"?: number | null,"prerequisites"?: string | null,"priority"?: string | null,"progress_pct"?: number | null,"source_ref"?: string | null,"source_system"?: string | null,"specialty"?: string | null,"specialty_status"?: string | null,"status"?: string | null,"title": string,"work_order_id"?: string | null
                  }
                  Update: {
                    "campaign_id"?: string,"created_at"?: string,"estimated_duration_h"?: number | null,"id"?: string,"item_type"?: string | null,"loto_required"?: boolean | null,"loto_status_note"?: string | null,"people"?: number | null,"prerequisites"?: string | null,"priority"?: string | null,"progress_pct"?: number | null,"source_ref"?: string | null,"source_system"?: string | null,"specialty"?: string | null,"specialty_status"?: string | null,"status"?: string | null,"title"?: string,"work_order_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "shutdown_work_items_campaign_id_fkey"
      columns: ["campaign_id"]
isOneToOne: false
      referencedRelation: "shutdown_campaigns"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "shutdown_work_items_work_order_id_fkey"
      columns: ["work_order_id"]
isOneToOne: false
      referencedRelation: "work_orders"
      referencedColumns: ["id"]
    }
                  ]
                },"sites": {
                  Row: {
                    "archived_at": string | null,"archived_by": string | null,"code": string,"created_at": string,"created_by": string | null,"id": string,"name": string,"updated_at": string,"updated_by": string | null,"version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"archived_by"?: string | null,"code": string,"created_at"?: string,"created_by"?: string | null,"id"?: string,"name": string,"updated_at"?: string,"updated_by"?: string | null,"version"?: number
                  }
                  Update: {
                    "archived_at"?: string | null,"archived_by"?: string | null,"code"?: string,"created_at"?: string,"created_by"?: string | null,"id"?: string,"name"?: string,"updated_at"?: string,"updated_by"?: string | null,"version"?: number
                  }
                  Relationships: [
                    
                  ]
                },"skills": {
                  Row: {
                    "code": string,"id": string,"name": string,"requires_certification": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "code": string,"id"?: string,"name": string,"requires_certification"?: boolean
                  }
                  Update: {
                    "code"?: string,"id"?: string,"name"?: string,"requires_certification"?: boolean
                  }
                  Relationships: [
                    
                  ]
                },"staff": {
                  Row: {
                    "archived_at": string | null,"archived_by": string | null,"created_at": string,"created_by": string | null,"daily_capacity_h": number,"email": string | null,"full_name": string,"id": string,"internal_id": string | null,"is_executor": boolean,"is_validator": boolean,"phone": string | null,"profile_id": string | null,"shift_group": string,"source_ref": string | null,"source_system": string | null,"specialty": string | null,"status": string,"team_id": string | null,"updated_at": string,"updated_by": string | null,"version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"archived_by"?: string | null,"created_at"?: string,"created_by"?: string | null,"daily_capacity_h"?: number,"email"?: string | null,"full_name": string,"id"?: string,"internal_id"?: string | null,"is_executor"?: boolean,"is_validator"?: boolean,"phone"?: string | null,"profile_id"?: string | null,"shift_group"?: string,"source_ref"?: string | null,"source_system"?: string | null,"specialty"?: string | null,"status"?: string,"team_id"?: string | null,"updated_at"?: string,"updated_by"?: string | null,"version"?: number
                  }
                  Update: {
                    "archived_at"?: string | null,"archived_by"?: string | null,"created_at"?: string,"created_by"?: string | null,"daily_capacity_h"?: number,"email"?: string | null,"full_name"?: string,"id"?: string,"internal_id"?: string | null,"is_executor"?: boolean,"is_validator"?: boolean,"phone"?: string | null,"profile_id"?: string | null,"shift_group"?: string,"source_ref"?: string | null,"source_system"?: string | null,"specialty"?: string | null,"status"?: string,"team_id"?: string | null,"updated_at"?: string,"updated_by"?: string | null,"version"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "staff_profile_id_fkey"
      columns: ["profile_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "staff_team_id_fkey"
      columns: ["team_id"]
isOneToOne: false
      referencedRelation: "teams"
      referencedColumns: ["id"]
    }
                  ]
                },"staff_skills": {
                  Row: {
                    "skill_id": string,"staff_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "skill_id": string,"staff_id": string
                  }
                  Update: {
                    "skill_id"?: string,"staff_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "staff_skills_skill_id_fkey"
      columns: ["skill_id"]
isOneToOne: false
      referencedRelation: "skills"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "staff_skills_staff_id_fkey"
      columns: ["staff_id"]
isOneToOne: false
      referencedRelation: "staff"
      referencedColumns: ["id"]
    }
                  ]
                },"staff_team_history": {
                  Row: {
                    "changed_at": string,"changed_by": string | null,"id": string,"shift_group": string | null,"staff_id": string,"team_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "changed_at"?: string,"changed_by"?: string | null,"id"?: string,"shift_group"?: string | null,"staff_id": string,"team_id"?: string | null
                  }
                  Update: {
                    "changed_at"?: string,"changed_by"?: string | null,"id"?: string,"shift_group"?: string | null,"staff_id"?: string,"team_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "staff_team_history_staff_id_fkey"
      columns: ["staff_id"]
isOneToOne: false
      referencedRelation: "staff"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "staff_team_history_team_id_fkey"
      columns: ["team_id"]
isOneToOne: false
      referencedRelation: "teams"
      referencedColumns: ["id"]
    }
                  ]
                },"staff_unavailability": {
                  Row: {
                    "created_at": string,"created_by": string | null,"ends_on": string,"id": string,"reason": string | null,"staff_id": string,"starts_on": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"ends_on": string,"id"?: string,"reason"?: string | null,"staff_id": string,"starts_on": string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"ends_on"?: string,"id"?: string,"reason"?: string | null,"staff_id"?: string,"starts_on"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "staff_unavailability_staff_id_fkey"
      columns: ["staff_id"]
isOneToOne: false
      referencedRelation: "staff"
      referencedColumns: ["id"]
    }
                  ]
                },"stock_locations": {
                  Row: {
                    "archived_at": string | null,"code": string,"id": string,"name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"code": string,"id"?: string,"name": string
                  }
                  Update: {
                    "archived_at"?: string | null,"code"?: string,"id"?: string,"name"?: string
                  }
                  Relationships: [
                    
                  ]
                },"stock_movements": {
                  Row: {
                    "id": string,"item_id": string,"location_id": string | null,"move_type": Database["public"]['Enums']["stock_move_type"],"moved_at": string,"moved_by": string | null,"quantity": number,"reason": string,"reference": string | null,"work_order_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: string,"item_id": string,"location_id"?: string | null,"move_type": Database["public"]['Enums']["stock_move_type"],"moved_at"?: string,"moved_by"?: string | null,"quantity": number,"reason": string,"reference"?: string | null,"work_order_id"?: string | null
                  }
                  Update: {
                    "id"?: string,"item_id"?: string,"location_id"?: string | null,"move_type"?: Database["public"]['Enums']["stock_move_type"],"moved_at"?: string,"moved_by"?: string | null,"quantity"?: number,"reason"?: string,"reference"?: string | null,"work_order_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "stock_movements_item_id_fkey"
      columns: ["item_id"]
isOneToOne: false
      referencedRelation: "inventory_items"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "stock_movements_item_id_fkey"
      columns: ["item_id"]
isOneToOne: false
      referencedRelation: "v_stock_available"
      referencedColumns: ["item_id"]
    },{
      foreignKeyName: "stock_movements_location_id_fkey"
      columns: ["location_id"]
isOneToOne: false
      referencedRelation: "stock_locations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "stock_movements_work_order_id_fkey"
      columns: ["work_order_id"]
isOneToOne: false
      referencedRelation: "work_orders"
      referencedColumns: ["id"]
    }
                  ]
                },"stock_reservations": {
                  Row: {
                    "id": string,"item_id": string,"quantity": number,"reserved_at": string,"reserved_by": string | null,"status": string,"work_order_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: string,"item_id": string,"quantity": number,"reserved_at"?: string,"reserved_by"?: string | null,"status"?: string,"work_order_id": string
                  }
                  Update: {
                    "id"?: string,"item_id"?: string,"quantity"?: number,"reserved_at"?: string,"reserved_by"?: string | null,"status"?: string,"work_order_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "stock_reservations_item_id_fkey"
      columns: ["item_id"]
isOneToOne: false
      referencedRelation: "inventory_items"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "stock_reservations_item_id_fkey"
      columns: ["item_id"]
isOneToOne: false
      referencedRelation: "v_stock_available"
      referencedColumns: ["item_id"]
    },{
      foreignKeyName: "stock_reservations_work_order_id_fkey"
      columns: ["work_order_id"]
isOneToOne: false
      referencedRelation: "work_orders"
      referencedColumns: ["id"]
    }
                  ]
                },"task_template_operations": {
                  Row: {
                    "description": string,"expected_result": string | null,"id": string,"seq": number,"template_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "description": string,"expected_result"?: string | null,"id"?: string,"seq": number,"template_id": string
                  }
                  Update: {
                    "description"?: string,"expected_result"?: string | null,"id"?: string,"seq"?: number,"template_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "task_template_operations_template_id_fkey"
      columns: ["template_id"]
isOneToOne: false
      referencedRelation: "task_templates"
      referencedColumns: ["id"]
    }
                  ]
                },"task_templates": {
                  Row: {
                    "acceptance_criteria": string | null,"approved_at": string | null,"approved_by": string | null,"archived_at": string | null,"archived_by": string | null,"campaign_kind": string | null,"code": string | null,"content_status": string,"created_at": string,"created_by": string | null,"criticality": string | null,"description": string | null,"equipment_family": string | null,"equipment_id": string | null,"estimated_duration_h": number | null,"frequency": string | null,"id": string,"location_id": string | null,"loto_required": boolean,"prerequisites": string | null,"required_people": number | null,"source_ref": string | null,"source_system": string | null,"specialty": string | null,"title": string,"tools": string | null,"updated_at": string,"updated_by": string | null,"version": number,"wo_type": Database["public"]['Enums']["wo_type"]
                  }
                  ComputedFields: never
                  Insert: {
                    "acceptance_criteria"?: string | null,"approved_at"?: string | null,"approved_by"?: string | null,"archived_at"?: string | null,"archived_by"?: string | null,"campaign_kind"?: string | null,"code"?: string | null,"content_status"?: string,"created_at"?: string,"created_by"?: string | null,"criticality"?: string | null,"description"?: string | null,"equipment_family"?: string | null,"equipment_id"?: string | null,"estimated_duration_h"?: number | null,"frequency"?: string | null,"id"?: string,"location_id"?: string | null,"loto_required"?: boolean,"prerequisites"?: string | null,"required_people"?: number | null,"source_ref"?: string | null,"source_system"?: string | null,"specialty"?: string | null,"title": string,"tools"?: string | null,"updated_at"?: string,"updated_by"?: string | null,"version"?: number,"wo_type"?: Database["public"]['Enums']["wo_type"]
                  }
                  Update: {
                    "acceptance_criteria"?: string | null,"approved_at"?: string | null,"approved_by"?: string | null,"archived_at"?: string | null,"archived_by"?: string | null,"campaign_kind"?: string | null,"code"?: string | null,"content_status"?: string,"created_at"?: string,"created_by"?: string | null,"criticality"?: string | null,"description"?: string | null,"equipment_family"?: string | null,"equipment_id"?: string | null,"estimated_duration_h"?: number | null,"frequency"?: string | null,"id"?: string,"location_id"?: string | null,"loto_required"?: boolean,"prerequisites"?: string | null,"required_people"?: number | null,"source_ref"?: string | null,"source_system"?: string | null,"specialty"?: string | null,"title"?: string,"tools"?: string | null,"updated_at"?: string,"updated_by"?: string | null,"version"?: number,"wo_type"?: Database["public"]['Enums']["wo_type"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "task_templates_equipment_id_fkey"
      columns: ["equipment_id"]
isOneToOne: false
      referencedRelation: "equipment"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "task_templates_location_id_fkey"
      columns: ["location_id"]
isOneToOne: false
      referencedRelation: "locations"
      referencedColumns: ["id"]
    }
                  ]
                },"teams": {
                  Row: {
                    "archived_at": string | null,"archived_by": string | null,"code": string,"created_at": string,"created_by": string | null,"id": string,"kind": string,"name": string,"updated_at": string,"updated_by": string | null,"version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"archived_by"?: string | null,"code": string,"created_at"?: string,"created_by"?: string | null,"id"?: string,"kind"?: string,"name": string,"updated_at"?: string,"updated_by"?: string | null,"version"?: number
                  }
                  Update: {
                    "archived_at"?: string | null,"archived_by"?: string | null,"code"?: string,"created_at"?: string,"created_by"?: string | null,"id"?: string,"kind"?: string,"name"?: string,"updated_at"?: string,"updated_by"?: string | null,"version"?: number
                  }
                  Relationships: [
                    
                  ]
                },"user_roles": {
                  Row: {
                    "granted_at": string,"granted_by": string | null,"id": string,"role_code": string,"scope_team_id": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "granted_at"?: string,"granted_by"?: string | null,"id"?: string,"role_code": string,"scope_team_id"?: string | null,"user_id": string
                  }
                  Update: {
                    "granted_at"?: string,"granted_by"?: string | null,"id"?: string,"role_code"?: string,"scope_team_id"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "user_roles_role_code_fkey"
      columns: ["role_code"]
isOneToOne: false
      referencedRelation: "roles"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "user_roles_scope_team_fk"
      columns: ["scope_team_id"]
isOneToOne: false
      referencedRelation: "teams"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "user_roles_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"weekly_plans": {
                  Row: {
                    "created_at": string,"created_by": string | null,"current_version": number,"id": string,"notes": string | null,"publish_deadline": string | null,"site_id": string,"status": Database["public"]['Enums']["plan_status"],"title": string | null,"updated_at": string,"updated_by": string | null,"validated_at": string | null,"validated_by": string | null,"version": number,"week_start": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"current_version"?: number,"id"?: string,"notes"?: string | null,"publish_deadline"?: string | null,"site_id": string,"status"?: Database["public"]['Enums']["plan_status"],"title"?: string | null,"updated_at"?: string,"updated_by"?: string | null,"validated_at"?: string | null,"validated_by"?: string | null,"version"?: number,"week_start": string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"current_version"?: number,"id"?: string,"notes"?: string | null,"publish_deadline"?: string | null,"site_id"?: string,"status"?: Database["public"]['Enums']["plan_status"],"title"?: string | null,"updated_at"?: string,"updated_by"?: string | null,"validated_at"?: string | null,"validated_by"?: string | null,"version"?: number,"week_start"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "weekly_plans_site_id_fkey"
      columns: ["site_id"]
isOneToOne: false
      referencedRelation: "sites"
      referencedColumns: ["id"]
    }
                  ]
                },"work_order_assignments": {
                  Row: {
                    "ack_comment": string | null,"ack_status": Database["public"]['Enums']["ack_status"],"acked_at": string | null,"assigned_at": string,"assigned_by": string | null,"id": string,"plan_item_id": string | null,"role": string,"staff_id": string | null,"team_id": string | null,"viewed_at": string | null,"work_order_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "ack_comment"?: string | null,"ack_status"?: Database["public"]['Enums']["ack_status"],"acked_at"?: string | null,"assigned_at"?: string,"assigned_by"?: string | null,"id"?: string,"plan_item_id"?: string | null,"role"?: string,"staff_id"?: string | null,"team_id"?: string | null,"viewed_at"?: string | null,"work_order_id": string
                  }
                  Update: {
                    "ack_comment"?: string | null,"ack_status"?: Database["public"]['Enums']["ack_status"],"acked_at"?: string | null,"assigned_at"?: string,"assigned_by"?: string | null,"id"?: string,"plan_item_id"?: string | null,"role"?: string,"staff_id"?: string | null,"team_id"?: string | null,"viewed_at"?: string | null,"work_order_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "woa_plan_item_fk"
      columns: ["plan_item_id"]
isOneToOne: false
      referencedRelation: "plan_items"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "work_order_assignments_staff_id_fkey"
      columns: ["staff_id"]
isOneToOne: false
      referencedRelation: "staff"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "work_order_assignments_team_id_fkey"
      columns: ["team_id"]
isOneToOne: false
      referencedRelation: "teams"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "work_order_assignments_work_order_id_fkey"
      columns: ["work_order_id"]
isOneToOne: false
      referencedRelation: "work_orders"
      referencedColumns: ["id"]
    }
                  ]
                },"work_order_equipment": {
                  Row: {
                    "equipment_id": string,"is_primary": boolean,"work_order_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "equipment_id": string,"is_primary"?: boolean,"work_order_id": string
                  }
                  Update: {
                    "equipment_id"?: string,"is_primary"?: boolean,"work_order_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "work_order_equipment_equipment_id_fkey"
      columns: ["equipment_id"]
isOneToOne: false
      referencedRelation: "equipment"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "work_order_equipment_work_order_id_fkey"
      columns: ["work_order_id"]
isOneToOne: false
      referencedRelation: "work_orders"
      referencedColumns: ["id"]
    }
                  ]
                },"work_order_events": {
                  Row: {
                    "actor_id": string | null,"client_op_id": string | null,"comment": string | null,"created_at": string,"event_type": string,"from_status": Database["public"]['Enums']["wo_status"] | null,"id": string,"payload": Json | null,"resolved_at": string | null,"resolved_by": string | null,"to_status": Database["public"]['Enums']["wo_status"] | null,"work_order_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "actor_id"?: string | null,"client_op_id"?: string | null,"comment"?: string | null,"created_at"?: string,"event_type": string,"from_status"?: Database["public"]['Enums']["wo_status"] | null,"id"?: string,"payload"?: Json | null,"resolved_at"?: string | null,"resolved_by"?: string | null,"to_status"?: Database["public"]['Enums']["wo_status"] | null,"work_order_id": string
                  }
                  Update: {
                    "actor_id"?: string | null,"client_op_id"?: string | null,"comment"?: string | null,"created_at"?: string,"event_type"?: string,"from_status"?: Database["public"]['Enums']["wo_status"] | null,"id"?: string,"payload"?: Json | null,"resolved_at"?: string | null,"resolved_by"?: string | null,"to_status"?: Database["public"]['Enums']["wo_status"] | null,"work_order_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "work_order_events_work_order_id_fkey"
      columns: ["work_order_id"]
isOneToOne: false
      referencedRelation: "work_orders"
      referencedColumns: ["id"]
    }
                  ]
                },"work_order_operations": {
                  Row: {
                    "created_at": string,"description": string,"done": boolean,"done_at": string | null,"done_by": string | null,"equipment_id": string | null,"expected_result": string | null,"id": string,"seq": number,"work_order_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"description": string,"done"?: boolean,"done_at"?: string | null,"done_by"?: string | null,"equipment_id"?: string | null,"expected_result"?: string | null,"id"?: string,"seq": number,"work_order_id": string
                  }
                  Update: {
                    "created_at"?: string,"description"?: string,"done"?: boolean,"done_at"?: string | null,"done_by"?: string | null,"equipment_id"?: string | null,"expected_result"?: string | null,"id"?: string,"seq"?: number,"work_order_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "work_order_operations_equipment_id_fkey"
      columns: ["equipment_id"]
isOneToOne: false
      referencedRelation: "equipment"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "work_order_operations_work_order_id_fkey"
      columns: ["work_order_id"]
isOneToOne: false
      referencedRelation: "work_orders"
      referencedColumns: ["id"]
    }
                  ]
                },"work_order_parts": {
                  Row: {
                    "free_text": string | null,"id": string,"item_id": string | null,"quantity": number,"status": string,"work_order_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "free_text"?: string | null,"id"?: string,"item_id"?: string | null,"quantity": number,"status"?: string,"work_order_id": string
                  }
                  Update: {
                    "free_text"?: string | null,"id"?: string,"item_id"?: string | null,"quantity"?: number,"status"?: string,"work_order_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "work_order_parts_item_id_fkey"
      columns: ["item_id"]
isOneToOne: false
      referencedRelation: "inventory_items"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "work_order_parts_item_id_fkey"
      columns: ["item_id"]
isOneToOne: false
      referencedRelation: "v_stock_available"
      referencedColumns: ["item_id"]
    },{
      foreignKeyName: "work_order_parts_work_order_id_fkey"
      columns: ["work_order_id"]
isOneToOne: false
      referencedRelation: "work_orders"
      referencedColumns: ["id"]
    }
                  ]
                },"work_order_reports": {
                  Row: {
                    "actual_duration_h": number | null,"anomaly_found": string | null,"diagnosis": string | null,"id": string,"measurements": NonNullable<Json>,"not_done_reason": string | null,"observations": string | null,"operations_done": string | null,"participants": string | null,"recommendation": string | null,"result": Database["public"]['Enums']["report_result"],"submitted_at": string,"submitted_by": string | null,"verification_comment": string | null,"verified_at": string | null,"verified_by": string | null,"work_order_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "actual_duration_h"?: number | null,"anomaly_found"?: string | null,"diagnosis"?: string | null,"id"?: string,"measurements"?: NonNullable<Json>,"not_done_reason"?: string | null,"observations"?: string | null,"operations_done"?: string | null,"participants"?: string | null,"recommendation"?: string | null,"result": Database["public"]['Enums']["report_result"],"submitted_at"?: string,"submitted_by"?: string | null,"verification_comment"?: string | null,"verified_at"?: string | null,"verified_by"?: string | null,"work_order_id": string
                  }
                  Update: {
                    "actual_duration_h"?: number | null,"anomaly_found"?: string | null,"diagnosis"?: string | null,"id"?: string,"measurements"?: NonNullable<Json>,"not_done_reason"?: string | null,"observations"?: string | null,"operations_done"?: string | null,"participants"?: string | null,"recommendation"?: string | null,"result"?: Database["public"]['Enums']["report_result"],"submitted_at"?: string,"submitted_by"?: string | null,"verification_comment"?: string | null,"verified_at"?: string | null,"verified_by"?: string | null,"work_order_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "work_order_reports_work_order_id_fkey"
      columns: ["work_order_id"]
isOneToOne: true
      referencedRelation: "work_orders"
      referencedColumns: ["id"]
    }
                  ]
                },"work_order_required_skills": {
                  Row: {
                    "skill_id": string,"work_order_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "skill_id": string,"work_order_id": string
                  }
                  Update: {
                    "skill_id"?: string,"work_order_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "work_order_required_skills_skill_id_fkey"
      columns: ["skill_id"]
isOneToOne: false
      referencedRelation: "skills"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "work_order_required_skills_work_order_id_fkey"
      columns: ["work_order_id"]
isOneToOne: false
      referencedRelation: "work_orders"
      referencedColumns: ["id"]
    }
                  ]
                },"work_orders": {
                  Row: {
                    "acceptance_criteria": string | null,"archived_at": string | null,"archived_by": string | null,"closed_at": string | null,"closed_by": string | null,"created_at": string,"created_by": string | null,"description": string | null,"desired_end": string | null,"desired_start": string | null,"documents": string | null,"due_at": string | null,"estimated_duration_h": number | null,"estimated_manhours": number | null,"id": string,"loto_reference": string | null,"loto_required": boolean,"loto_status": Database["public"]['Enums']["loto_status"],"loto_validated_at": string | null,"loto_validated_by": string | null,"number": string,"objective": string | null,"permit_reference": string | null,"permit_required": boolean,"permit_validated_at": string | null,"permit_validated_by": string | null,"pm_plan_id": string | null,"prepared_by": string | null,"prerequisites": string | null,"priority": Database["public"]['Enums']["wo_priority"],"requested_by": string | null,"required_people": number | null,"routine_block_id": string | null,"scope_justification": string | null,"shutdown_campaign_id": string | null,"site_conditions": string | null,"source_ref": string | null,"source_system": string | null,"specialty": string | null,"status": Database["public"]['Enums']["wo_status"],"team_id": string | null,"template_id": string | null,"template_version": number | null,"title": string,"tools": string | null,"updated_at": string,"updated_by": string | null,"validated_at": string | null,"validated_by": string | null,"version": number,"wo_type": Database["public"]['Enums']["wo_type"],"work_request_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "acceptance_criteria"?: string | null,"archived_at"?: string | null,"archived_by"?: string | null,"closed_at"?: string | null,"closed_by"?: string | null,"created_at"?: string,"created_by"?: string | null,"description"?: string | null,"desired_end"?: string | null,"desired_start"?: string | null,"documents"?: string | null,"due_at"?: string | null,"estimated_duration_h"?: number | null,"estimated_manhours"?: number | null,"id"?: string,"loto_reference"?: string | null,"loto_required"?: boolean,"loto_status"?: Database["public"]['Enums']["loto_status"],"loto_validated_at"?: string | null,"loto_validated_by"?: string | null,"number"?: string,"objective"?: string | null,"permit_reference"?: string | null,"permit_required"?: boolean,"permit_validated_at"?: string | null,"permit_validated_by"?: string | null,"pm_plan_id"?: string | null,"prepared_by"?: string | null,"prerequisites"?: string | null,"priority"?: Database["public"]['Enums']["wo_priority"],"requested_by"?: string | null,"required_people"?: number | null,"routine_block_id"?: string | null,"scope_justification"?: string | null,"shutdown_campaign_id"?: string | null,"site_conditions"?: string | null,"source_ref"?: string | null,"source_system"?: string | null,"specialty"?: string | null,"status"?: Database["public"]['Enums']["wo_status"],"team_id"?: string | null,"template_id"?: string | null,"template_version"?: number | null,"title": string,"tools"?: string | null,"updated_at"?: string,"updated_by"?: string | null,"validated_at"?: string | null,"validated_by"?: string | null,"version"?: number,"wo_type": Database["public"]['Enums']["wo_type"],"work_request_id"?: string | null
                  }
                  Update: {
                    "acceptance_criteria"?: string | null,"archived_at"?: string | null,"archived_by"?: string | null,"closed_at"?: string | null,"closed_by"?: string | null,"created_at"?: string,"created_by"?: string | null,"description"?: string | null,"desired_end"?: string | null,"desired_start"?: string | null,"documents"?: string | null,"due_at"?: string | null,"estimated_duration_h"?: number | null,"estimated_manhours"?: number | null,"id"?: string,"loto_reference"?: string | null,"loto_required"?: boolean,"loto_status"?: Database["public"]['Enums']["loto_status"],"loto_validated_at"?: string | null,"loto_validated_by"?: string | null,"number"?: string,"objective"?: string | null,"permit_reference"?: string | null,"permit_required"?: boolean,"permit_validated_at"?: string | null,"permit_validated_by"?: string | null,"pm_plan_id"?: string | null,"prepared_by"?: string | null,"prerequisites"?: string | null,"priority"?: Database["public"]['Enums']["wo_priority"],"requested_by"?: string | null,"required_people"?: number | null,"routine_block_id"?: string | null,"scope_justification"?: string | null,"shutdown_campaign_id"?: string | null,"site_conditions"?: string | null,"source_ref"?: string | null,"source_system"?: string | null,"specialty"?: string | null,"status"?: Database["public"]['Enums']["wo_status"],"team_id"?: string | null,"template_id"?: string | null,"template_version"?: number | null,"title"?: string,"tools"?: string | null,"updated_at"?: string,"updated_by"?: string | null,"validated_at"?: string | null,"validated_by"?: string | null,"version"?: number,"wo_type"?: Database["public"]['Enums']["wo_type"],"work_request_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "wo_pm_fk"
      columns: ["pm_plan_id"]
isOneToOne: false
      referencedRelation: "pm_plans"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "wo_routine_fk"
      columns: ["routine_block_id"]
isOneToOne: false
      referencedRelation: "routine_blocks"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "wo_shutdown_fk"
      columns: ["shutdown_campaign_id"]
isOneToOne: false
      referencedRelation: "shutdown_campaigns"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "work_orders_team_id_fkey"
      columns: ["team_id"]
isOneToOne: false
      referencedRelation: "teams"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "work_orders_template_id_fkey"
      columns: ["template_id"]
isOneToOne: false
      referencedRelation: "task_templates"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "work_orders_work_request_id_fkey"
      columns: ["work_request_id"]
isOneToOne: false
      referencedRelation: "work_requests"
      referencedColumns: ["id"]
    }
                  ]
                },"work_requests": {
                  Row: {
                    "created_at": string,"created_by": string | null,"description": string | null,"equipment_id": string | null,"id": string,"location_id": string | null,"number": string,"priority": Database["public"]['Enums']["wo_priority"],"reject_reason": string | null,"requested_by": string | null,"source_ref": string | null,"source_system": string | null,"status": Database["public"]['Enums']["di_status"],"title": string,"updated_at": string,"updated_by": string | null,"version": number,"work_order_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"description"?: string | null,"equipment_id"?: string | null,"id"?: string,"location_id"?: string | null,"number"?: string,"priority"?: Database["public"]['Enums']["wo_priority"],"reject_reason"?: string | null,"requested_by"?: string | null,"source_ref"?: string | null,"source_system"?: string | null,"status"?: Database["public"]['Enums']["di_status"],"title": string,"updated_at"?: string,"updated_by"?: string | null,"version"?: number,"work_order_id"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"description"?: string | null,"equipment_id"?: string | null,"id"?: string,"location_id"?: string | null,"number"?: string,"priority"?: Database["public"]['Enums']["wo_priority"],"reject_reason"?: string | null,"requested_by"?: string | null,"source_ref"?: string | null,"source_system"?: string | null,"status"?: Database["public"]['Enums']["di_status"],"title"?: string,"updated_at"?: string,"updated_by"?: string | null,"version"?: number,"work_order_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "work_requests_equipment_id_fkey"
      columns: ["equipment_id"]
isOneToOne: false
      referencedRelation: "equipment"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "work_requests_location_id_fkey"
      columns: ["location_id"]
isOneToOne: false
      referencedRelation: "locations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "work_requests_wo_fk"
      columns: ["work_order_id"]
isOneToOne: false
      referencedRelation: "work_orders"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            "v_stock_available": {
                  Row: {
                    "available": number | null,"code": string,"is_critical": boolean,"item_id": string,"min_qty": number | null,"name": string,"on_hand": number,"reorder_point": number | null,"reserved": number,"unit": string
                  }
                  ComputedFields: never
                  Insert: {
                           "available"?: never,"code"?: string | null,"is_critical"?: boolean | null,"item_id"?: string | null,"min_qty"?: number | null,"name"?: string | null,"on_hand"?: never,"reorder_point"?: number | null,"reserved"?: never,"unit"?: string | null
                         }
                        Update: {
                           "available"?: never,"code"?: string | null,"is_critical"?: boolean | null,"item_id"?: string | null,"min_qty"?: number | null,"name"?: string | null,"on_hand"?: never,"reorder_point"?: number | null,"reserved"?: never,"unit"?: string | null
                         }
                        Relationships: [
                    
                  ]
                }
          }
          Functions: {
            "ack_assignment":
{ Args: { "p_assignment": string,"p_comment"?: string,"p_status": Database["public"]['Enums']["ack_status"] }; Returns: undefined
                           },
"add_wo_comment":
{ Args: { "p_client_op_id"?: string,"p_comment": string,"p_payload"?: Json,"p_type"?: string,"p_wo": string }; Returns: string
                           },
"answer_clarification":
{ Args: { "p_answer": string,"p_event": string }; Returns: undefined
                           },
"archive_equipment":
{ Args: { "p_id": string,"p_reason": string,"p_status": Database["public"]['Enums']["equipment_status"] }; Returns: undefined
                           },
"close_work_order":
{ Args: { "p_accept": boolean,"p_comment"?: string,"p_wo": string }; Returns: undefined
                           },
"convert_request_to_wo":
{ Args: { "p_request": string,"p_wo_type"?: Database["public"]['Enums']["wo_type"] }; Returns: string
                           },
"create_wo_from_template":
{ Args: { "p_equipment"?: (string)[],"p_template": string,"p_title"?: string }; Returns: string
                           },
"delete_equipment_physically":
{ Args: { "p_backup_ref": string,"p_confirm_tag": string,"p_id": string }; Returns: undefined
                           },
"equipment_dependencies":
{ Args: { "p_id": string }; Returns: Json
                           },
"find_equipment_duplicates":
{ Args: { "p_exclude"?: string,"p_name"?: string,"p_tag": string }; Returns: {
              "id": string,"match": string,"name": string,"similarity": number,"status": Database["public"]['Enums']["equipment_status"],"tag": string
            }[]
                           },
"mark_assignment_viewed":
{ Args: { "p_assignment": string }; Returns: undefined
                           },
"mark_notifications_read":
{ Args: { "p_ids"?: (string)[] }; Returns: number
                           },
"my_permissions":
{ Args: Record<PropertyKey, never>; Returns: string[]
                           },
"my_roles":
{ Args: Record<PropertyKey, never>; Returns: string[]
                           },
"pending_actions":
{ Args: Record<PropertyKey, never>; Returns: {
              "detail": string,"entity": string,"entity_id": string,"kind": string,"label": string,"severity": string,"since": string
            }[]
                           },
"plan_check":
{ Args: { "p_plan": string }; Returns: Json
                           },
"plan_set_status":
{ Args: { "p_comment"?: string,"p_plan": string,"p_status": Database["public"]['Enums']["plan_status"] }; Returns: Json
                           },
"publish_plan":
{ Args: { "p_confirm_warnings"?: boolean,"p_plan": string }; Returns: Json
                           },
"record_stock_movement":
{ Args: { "p_item": string,"p_qty": number,"p_reason": string,"p_reference"?: string,"p_type": Database["public"]['Enums']["stock_move_type"],"p_wo"?: string }; Returns: string
                           },
"routine_block_equipment":
{ Args: { "p_block": string }; Returns: {
              "archive_reason": string | null,
"archived_at": string | null,
"archived_by": string | null,
"commissioning_date": string | null,
"created_at": string,
"created_by": string | null,
"criticality": string | null,
"criticality_source": string | null,
"data_quality": NonNullable<Json>,
"electrical_room": string | null,
"equipment_class": string | null,
"family_code": string | null,
"family_label": string | null,
"id": string,
"imported_at": string | null,
"location_desc": string | null,
"location_id": string | null,
"manufacturer": string | null,
"mcc": string | null,
"model": string | null,
"name_en": string | null,
"name_fr": string | null,
"parent_id": string | null,
"power_kw": number | null,
"serial_number": string | null,
"site_id": string,
"source_ref": string | null,
"source_system": string | null,
"specialty": string | null,
"status": Database["public"]['Enums']["equipment_status"],
"tag": string,
"tag_norm": string | null,
"tag_original": string | null,
"tech_data": NonNullable<Json>,
"updated_at": string,
"updated_by": string | null,
"version": number,
"voltage": string | null
            }[]
                          SetofOptions: {
        from: "*"
        to: "equipment"
        isOneToOne: false
        isSetofReturn: true
      } },
"show_limit":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"show_trgm":
{ Args: { "": string }; Returns: (string)[]
                           },
"submit_report":
{ Args: { "p_actual_duration_h": number,"p_anomaly": string,"p_diagnosis": string,"p_done_operations"?: (string)[],"p_measurements": Json,"p_not_done_reason": string,"p_observations": string,"p_operations_done": string,"p_participants": string,"p_parts"?: Json,"p_recommendation": string,"p_result": Database["public"]['Enums']["report_result"],"p_wo": string }; Returns: string
                           },
"validate_loto":
{ Args: { "p_comment"?: string,"p_reference": string,"p_wo": string }; Returns: undefined
                           },
"validate_permit":
{ Args: { "p_reference": string,"p_wo": string }; Returns: undefined
                           },
"wo_readiness":
{ Args: { "p_wo": string }; Returns: Json
                           },
"wo_transition":
{ Args: { "p_comment"?: string,"p_to": Database["public"]['Enums']["wo_status"],"p_wo": string }; Returns: undefined
                           }
          }
          Enums: {
            "ack_status": "non_consulte"|"consulte"|"accepte"|"clarification"|"bloque"|"indisponible","di_status": "nouvelle"|"en_analyse"|"acceptee"|"rejetee"|"transformee"|"cloturee","equipment_status": "actif"|"reserve"|"indisponible"|"declasse"|"archive","location_level": "site"|"unite"|"zone"|"sous_zone"|"systeme","loto_status": "non_requis"|"a_preparer"|"prepare"|"valide"|"refuse","plan_status": "brouillon"|"pret_a_valider"|"valide"|"diffuse"|"modifie_apres_diffusion"|"cloture"|"annule","relation_type": "contient"|"appartient_systeme"|"localise_dans"|"mesure"|"commande"|"alimente"|"protege"|"entraine"|"associe"|"depend_de","report_result": "realise"|"partiel"|"non_realise","slot_code": "NORMAL"|"S1"|"S2"|"S3","stock_move_type": "reception"|"entree"|"sortie"|"sortie_ot"|"retour"|"transfert_out"|"transfert_in"|"ajustement_plus"|"ajustement_moins"|"rebut","wo_priority": "P1"|"P2"|"P3"|"P4","wo_status": "brouillon"|"a_completer"|"pret_a_valider"|"valide"|"a_diffuser"|"diffuse"|"pris_en_charge"|"en_cours"|"en_pause"|"termine_technique"|"a_verifier"|"cloture"|"bloque"|"reporte"|"annule"|"refuse"|"attente_pdr"|"attente_consignation","wo_type": "preventif"|"correctif"|"inspection"|"calibration"|"installation"|"essai"|"amelioration"|"arret"|"autre"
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
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            "ack_status": ["non_consulte", "consulte", "accepte", "clarification", "bloque", "indisponible"],"di_status": ["nouvelle", "en_analyse", "acceptee", "rejetee", "transformee", "cloturee"],"equipment_status": ["actif", "reserve", "indisponible", "declasse", "archive"],"location_level": ["site", "unite", "zone", "sous_zone", "systeme"],"loto_status": ["non_requis", "a_preparer", "prepare", "valide", "refuse"],"plan_status": ["brouillon", "pret_a_valider", "valide", "diffuse", "modifie_apres_diffusion", "cloture", "annule"],"relation_type": ["contient", "appartient_systeme", "localise_dans", "mesure", "commande", "alimente", "protege", "entraine", "associe", "depend_de"],"report_result": ["realise", "partiel", "non_realise"],"slot_code": ["NORMAL", "S1", "S2", "S3"],"stock_move_type": ["reception", "entree", "sortie", "sortie_ot", "retour", "transfert_out", "transfert_in", "ajustement_plus", "ajustement_moins", "rebut"],"wo_priority": ["P1", "P2", "P3", "P4"],"wo_status": ["brouillon", "a_completer", "pret_a_valider", "valide", "a_diffuser", "diffuse", "pris_en_charge", "en_cours", "en_pause", "termine_technique", "a_verifier", "cloture", "bloque", "reporte", "annule", "refuse", "attente_pdr", "attente_consignation"],"wo_type": ["preventif", "correctif", "inspection", "calibration", "installation", "essai", "amelioration", "arret", "autre"]
          }
        }
} as const
