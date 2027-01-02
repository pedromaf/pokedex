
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
            "balls": {
                  Row: {
                    "id": number,"is_hisuian": boolean,"name": string,"slug": string,"sort_order": number
                  }
                  ComputedFields: never
                  Insert: {
                    "id": number,"is_hisuian"?: boolean,"name": string,"slug": string,"sort_order": number
                  }
                  Update: {
                    "id"?: number,"is_hisuian"?: boolean,"name"?: string,"slug"?: string,"sort_order"?: number
                  }
                  Relationships: [
                    
                  ]
                },"boxes": {
                  Row: {
                    "default_number": number,"id": string,"name": string | null,"position": number,"storage_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "default_number": number,"id"?: string,"name"?: string | null,"position": number,"storage_id": string,"user_id": string
                  }
                  Update: {
                    "default_number"?: number,"id"?: string,"name"?: string | null,"position"?: number,"storage_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "boxes_storage_id_user_id_fkey"
      columns: ["storage_id","user_id"]
isOneToOne: false
      referencedRelation: "storages"
      referencedColumns: ["id","user_id"]
    }
                  ]
                },"forms": {
                  Row: {
                    "form_name": string | null,"form_slug": string | null,"gender": Database["public"]['Enums']["form_gender"] | null,"id": number,"introduced_in_version_group_id": number,"is_default": boolean,"is_storable": boolean,"kind": Database["public"]['Enums']["form_kind"],"name": string,"pokemon_id": number,"region_id": number | null,"shiny_available": boolean,"slug": string,"sort_order": number,"species_id": number,"sprite_female": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "form_name"?: string | null,"form_slug"?: string | null,"gender"?: Database["public"]['Enums']["form_gender"] | null,"id": number,"introduced_in_version_group_id": number,"is_default": boolean,"is_storable": boolean,"kind": Database["public"]['Enums']["form_kind"],"name": string,"pokemon_id": number,"region_id"?: number | null,"shiny_available"?: boolean,"slug": string,"sort_order": number,"species_id": number,"sprite_female"?: boolean
                  }
                  Update: {
                    "form_name"?: string | null,"form_slug"?: string | null,"gender"?: Database["public"]['Enums']["form_gender"] | null,"id"?: number,"introduced_in_version_group_id"?: number,"is_default"?: boolean,"is_storable"?: boolean,"kind"?: Database["public"]['Enums']["form_kind"],"name"?: string,"pokemon_id"?: number,"region_id"?: number | null,"shiny_available"?: boolean,"slug"?: string,"sort_order"?: number,"species_id"?: number,"sprite_female"?: boolean
                  }
                  Relationships: [
                    {
      foreignKeyName: "forms_introduced_in_version_group_id_fkey"
      columns: ["introduced_in_version_group_id"]
isOneToOne: false
      referencedRelation: "version_groups"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "forms_region_id_fkey"
      columns: ["region_id"]
isOneToOne: false
      referencedRelation: "regions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "forms_species_id_fkey"
      columns: ["species_id"]
isOneToOne: false
      referencedRelation: "species"
      referencedColumns: ["id"]
    }
                  ]
                },"game_balls": {
                  Row: {
                    "ball_id": number,"version_group_id": number
                  }
                  ComputedFields: never
                  Insert: {
                    "ball_id": number,"version_group_id": number
                  }
                  Update: {
                    "ball_id"?: number,"version_group_id"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "game_balls_ball_id_fkey"
      columns: ["ball_id"]
isOneToOne: false
      referencedRelation: "balls"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "game_balls_version_group_id_fkey"
      columns: ["version_group_id"]
isOneToOne: false
      referencedRelation: "version_groups"
      referencedColumns: ["id"]
    }
                  ]
                },"game_forms": {
                  Row: {
                    "form_id": number,"version_group_id": number
                  }
                  ComputedFields: never
                  Insert: {
                    "form_id": number,"version_group_id": number
                  }
                  Update: {
                    "form_id"?: number,"version_group_id"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "game_forms_form_id_fkey"
      columns: ["form_id"]
isOneToOne: false
      referencedRelation: "forms"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "game_forms_version_group_id_fkey"
      columns: ["version_group_id"]
isOneToOne: false
      referencedRelation: "version_groups"
      referencedColumns: ["id"]
    }
                  ]
                },"games": {
                  Row: {
                    "box_count": number,"id": number,"name": string,"platform": Database["public"]['Enums']["game_platform"],"receives_transfers": boolean,"slots_per_box": number,"slug": string,"sort_order": number,"supports_saves": boolean,"version_group_id": number
                  }
                  ComputedFields: never
                  Insert: {
                    "box_count"?: number,"id": number,"name": string,"platform": Database["public"]['Enums']["game_platform"],"receives_transfers"?: boolean,"slots_per_box"?: number,"slug": string,"sort_order": number,"supports_saves"?: boolean,"version_group_id": number
                  }
                  Update: {
                    "box_count"?: number,"id"?: number,"name"?: string,"platform"?: Database["public"]['Enums']["game_platform"],"receives_transfers"?: boolean,"slots_per_box"?: number,"slug"?: string,"sort_order"?: number,"supports_saves"?: boolean,"version_group_id"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "games_version_group_id_fkey"
      columns: ["version_group_id"]
isOneToOne: false
      referencedRelation: "version_groups"
      referencedColumns: ["id"]
    }
                  ]
                },"generations": {
                  Row: {
                    "id": number,"main_region_id": number | null,"slug": string
                  }
                  ComputedFields: never
                  Insert: {
                    "id": number,"main_region_id"?: number | null,"slug": string
                  }
                  Update: {
                    "id"?: number,"main_region_id"?: number | null,"slug"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "generations_main_region_id_fkey"
      columns: ["main_region_id"]
isOneToOne: false
      referencedRelation: "regions"
      referencedColumns: ["id"]
    }
                  ]
                },"home_registrations": {
                  Row: {
                    "created_at": string,"form_id": number,"id": string,"is_shiny": boolean,"origin_dex_national": boolean,"origin_game_id": number | null,"origin_pokedex_id": number | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"form_id": number,"id"?: string,"is_shiny"?: boolean,"origin_dex_national"?: boolean,"origin_game_id"?: number | null,"origin_pokedex_id"?: number | null,"user_id"?: string
                  }
                  Update: {
                    "created_at"?: string,"form_id"?: number,"id"?: string,"is_shiny"?: boolean,"origin_dex_national"?: boolean,"origin_game_id"?: number | null,"origin_pokedex_id"?: number | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "home_registrations_form_id_fkey"
      columns: ["form_id"]
isOneToOne: false
      referencedRelation: "forms"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "home_registrations_origin_game_id_fkey"
      columns: ["origin_game_id"]
isOneToOne: false
      referencedRelation: "games"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "home_registrations_origin_pokedex_id_fkey"
      columns: ["origin_pokedex_id"]
isOneToOne: false
      referencedRelation: "pokedexes"
      referencedColumns: ["id"]
    }
                  ]
                },"layout_drafts": {
                  Row: {
                    "base_layout_version": number,"box_order": (string)[],"created_at": string,"id": string,"name": string,"placements": NonNullable<Json>,"storage_id": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "base_layout_version": number,"box_order": (string)[],"created_at"?: string,"id"?: string,"name": string,"placements"?: NonNullable<Json>,"storage_id": string,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "base_layout_version"?: number,"box_order"?: (string)[],"created_at"?: string,"id"?: string,"name"?: string,"placements"?: NonNullable<Json>,"storage_id"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "layout_drafts_storage_id_user_id_fkey"
      columns: ["storage_id","user_id"]
isOneToOne: false
      referencedRelation: "storages"
      referencedColumns: ["id","user_id"]
    }
                  ]
                },"living_dex_settings": {
                  Row: {
                    "normal_kinds": (Database["public"]['Enums']["form_kind"])[],"save_dex_every_dex": boolean,"save_dex_other_games": boolean,"shiny_kinds": (Database["public"]['Enums']["form_kind"])[],"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "normal_kinds"?: (Database["public"]['Enums']["form_kind"])[],"save_dex_every_dex"?: boolean,"save_dex_other_games"?: boolean,"shiny_kinds"?: (Database["public"]['Enums']["form_kind"])[],"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "normal_kinds"?: (Database["public"]['Enums']["form_kind"])[],"save_dex_every_dex"?: boolean,"save_dex_other_games"?: boolean,"shiny_kinds"?: (Database["public"]['Enums']["form_kind"])[],"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"mega_dex_entries": {
                  Row: {
                    "form_id": number,"sort_order": number,"stone_slug": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "form_id": number,"sort_order": number,"stone_slug"?: string | null
                  }
                  Update: {
                    "form_id"?: number,"sort_order"?: number,"stone_slug"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "mega_dex_entries_form_id_fkey"
      columns: ["form_id"]
isOneToOne: true
      referencedRelation: "forms"
      referencedColumns: ["id"]
    }
                  ]
                },"owned_pokemon": {
                  Row: {
                    "ball_id": number | null,"box_id": string | null,"counts_for_living_dex": boolean,"created_at": string,"form_id": number,"gender": Database["public"]['Enums']["form_gender"] | null,"has_gigantamax": boolean,"id": string,"is_alpha": boolean,"is_shiny": boolean,"level": number | null,"nickname": string | null,"notes": string | null,"origin_dex_national": boolean,"origin_game_id": number | null,"origin_pokedex_id": number | null,"ot_id": string | null,"ot_name": string | null,"reached_home": boolean,"slot_index": number | null,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "ball_id"?: number | null,"box_id"?: string | null,"counts_for_living_dex"?: boolean,"created_at"?: string,"form_id": number,"gender"?: Database["public"]['Enums']["form_gender"] | null,"has_gigantamax"?: boolean,"id"?: string,"is_alpha"?: boolean,"is_shiny"?: boolean,"level"?: number | null,"nickname"?: string | null,"notes"?: string | null,"origin_dex_national"?: boolean,"origin_game_id"?: number | null,"origin_pokedex_id"?: number | null,"ot_id"?: string | null,"ot_name"?: string | null,"reached_home"?: boolean,"slot_index"?: number | null,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "ball_id"?: number | null,"box_id"?: string | null,"counts_for_living_dex"?: boolean,"created_at"?: string,"form_id"?: number,"gender"?: Database["public"]['Enums']["form_gender"] | null,"has_gigantamax"?: boolean,"id"?: string,"is_alpha"?: boolean,"is_shiny"?: boolean,"level"?: number | null,"nickname"?: string | null,"notes"?: string | null,"origin_dex_national"?: boolean,"origin_game_id"?: number | null,"origin_pokedex_id"?: number | null,"ot_id"?: string | null,"ot_name"?: string | null,"reached_home"?: boolean,"slot_index"?: number | null,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "owned_pokemon_ball_id_fkey"
      columns: ["ball_id"]
isOneToOne: false
      referencedRelation: "balls"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "owned_pokemon_box_id_user_id_fkey"
      columns: ["box_id","user_id"]
isOneToOne: false
      referencedRelation: "boxes"
      referencedColumns: ["id","user_id"]
    },{
      foreignKeyName: "owned_pokemon_form_id_fkey"
      columns: ["form_id"]
isOneToOne: false
      referencedRelation: "forms"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "owned_pokemon_origin_game_id_fkey"
      columns: ["origin_game_id"]
isOneToOne: false
      referencedRelation: "games"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "owned_pokemon_origin_pokedex_id_fkey"
      columns: ["origin_pokedex_id"]
isOneToOne: false
      referencedRelation: "pokedexes"
      referencedColumns: ["id"]
    }
                  ]
                },"pokedex_entries": {
                  Row: {
                    "entry_number": number,"pokedex_id": number,"species_id": number
                  }
                  ComputedFields: never
                  Insert: {
                    "entry_number": number,"pokedex_id": number,"species_id": number
                  }
                  Update: {
                    "entry_number"?: number,"pokedex_id"?: number,"species_id"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "pokedex_entries_pokedex_id_fkey"
      columns: ["pokedex_id"]
isOneToOne: false
      referencedRelation: "pokedexes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "pokedex_entries_species_id_fkey"
      columns: ["species_id"]
isOneToOne: false
      referencedRelation: "species"
      referencedColumns: ["id"]
    }
                  ]
                },"pokedex_entry_forms": {
                  Row: {
                    "form_id": number,"pokedex_id": number,"sort_order": number,"species_id": number
                  }
                  ComputedFields: never
                  Insert: {
                    "form_id": number,"pokedex_id": number,"sort_order": number,"species_id": number
                  }
                  Update: {
                    "form_id"?: number,"pokedex_id"?: number,"sort_order"?: number,"species_id"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "pokedex_entry_forms_form_id_fkey"
      columns: ["form_id"]
isOneToOne: false
      referencedRelation: "forms"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "pokedex_entry_forms_pokedex_id_species_id_fkey"
      columns: ["pokedex_id","species_id"]
isOneToOne: false
      referencedRelation: "pokedex_entries"
      referencedColumns: ["pokedex_id","species_id"]
    }
                  ]
                },"pokedexes": {
                  Row: {
                    "dlc_version_group_id": number | null,"id": number,"name": string,"short_name": string | null,"slug": string,"sort_order": number,"version_group_id": number
                  }
                  ComputedFields: never
                  Insert: {
                    "dlc_version_group_id"?: number | null,"id": number,"name": string,"short_name"?: string | null,"slug": string,"sort_order": number,"version_group_id": number
                  }
                  Update: {
                    "dlc_version_group_id"?: number | null,"id"?: number,"name"?: string,"short_name"?: string | null,"slug"?: string,"sort_order"?: number,"version_group_id"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "pokedexes_dlc_version_group_id_fkey"
      columns: ["dlc_version_group_id"]
isOneToOne: false
      referencedRelation: "version_groups"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "pokedexes_version_group_id_fkey"
      columns: ["version_group_id"]
isOneToOne: false
      referencedRelation: "version_groups"
      referencedColumns: ["id"]
    }
                  ]
                },"regions": {
                  Row: {
                    "id": number,"name": string,"slug": string
                  }
                  ComputedFields: never
                  Insert: {
                    "id": number,"name": string,"slug": string
                  }
                  Update: {
                    "id"?: number,"name"?: string,"slug"?: string
                  }
                  Relationships: [
                    
                  ]
                },"save_form_progress": {
                  Row: {
                    "form_id": number,"pokedex_id": number,"save_id": string,"shiny_status": Database["public"]['Enums']["dex_status"] | null,"status": Database["public"]['Enums']["dex_status"] | null,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "form_id": number,"pokedex_id": number,"save_id": string,"shiny_status"?: Database["public"]['Enums']["dex_status"] | null,"status"?: Database["public"]['Enums']["dex_status"] | null,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "form_id"?: number,"pokedex_id"?: number,"save_id"?: string,"shiny_status"?: Database["public"]['Enums']["dex_status"] | null,"status"?: Database["public"]['Enums']["dex_status"] | null,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "save_form_progress_form_id_fkey"
      columns: ["form_id"]
isOneToOne: false
      referencedRelation: "forms"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "save_form_progress_pokedex_id_fkey"
      columns: ["pokedex_id"]
isOneToOne: false
      referencedRelation: "pokedexes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "save_form_progress_save_id_user_id_fkey"
      columns: ["save_id","user_id"]
isOneToOne: false
      referencedRelation: "saves"
      referencedColumns: ["id","user_id"]
    }
                  ]
                },"save_mega_progress": {
                  Row: {
                    "form_id": number,"save_id": string,"shiny_status": Database["public"]['Enums']["dex_status"] | null,"status": Database["public"]['Enums']["dex_status"] | null,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "form_id": number,"save_id": string,"shiny_status"?: Database["public"]['Enums']["dex_status"] | null,"status"?: Database["public"]['Enums']["dex_status"] | null,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "form_id"?: number,"save_id"?: string,"shiny_status"?: Database["public"]['Enums']["dex_status"] | null,"status"?: Database["public"]['Enums']["dex_status"] | null,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "save_mega_progress_form_id_fkey"
      columns: ["form_id"]
isOneToOne: false
      referencedRelation: "mega_dex_entries"
      referencedColumns: ["form_id"]
    },{
      foreignKeyName: "save_mega_progress_save_id_user_id_fkey"
      columns: ["save_id","user_id"]
isOneToOne: false
      referencedRelation: "saves"
      referencedColumns: ["id","user_id"]
    }
                  ]
                },"saves": {
                  Row: {
                    "created_at": string,"game_id": number,"id": string,"last_opened_at": string,"name": string | null,"trainer_id": string,"trainer_name": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"game_id": number,"id"?: string,"last_opened_at"?: string,"name"?: never,"trainer_id": string,"trainer_name": string,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "created_at"?: string,"game_id"?: number,"id"?: string,"last_opened_at"?: string,"name"?: never,"trainer_id"?: string,"trainer_name"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "saves_game_id_fkey"
      columns: ["game_id"]
isOneToOne: false
      referencedRelation: "games"
      referencedColumns: ["id"]
    }
                  ]
                },"species": {
                  Row: {
                    "gender_rate": number,"generation_id": number,"has_gender_differences": boolean,"id": number,"is_legendary": boolean,"is_mythical": boolean,"name": string,"slug": string
                  }
                  ComputedFields: never
                  Insert: {
                    "gender_rate": number,"generation_id": number,"has_gender_differences": boolean,"id": number,"is_legendary": boolean,"is_mythical": boolean,"name": string,"slug": string
                  }
                  Update: {
                    "gender_rate"?: number,"generation_id"?: number,"has_gender_differences"?: boolean,"id"?: number,"is_legendary"?: boolean,"is_mythical"?: boolean,"name"?: string,"slug"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "species_generation_id_fkey"
      columns: ["generation_id"]
isOneToOne: false
      referencedRelation: "generations"
      referencedColumns: ["id"]
    }
                  ]
                },"storages": {
                  Row: {
                    "box_count": number,"id": string,"kind": Database["public"]['Enums']["storage_kind"],"layout_version": number,"save_id": string | null,"slots_per_box": number,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "box_count": number,"id"?: string,"kind": Database["public"]['Enums']["storage_kind"],"layout_version"?: number,"save_id"?: string | null,"slots_per_box": number,"user_id": string
                  }
                  Update: {
                    "box_count"?: number,"id"?: string,"kind"?: Database["public"]['Enums']["storage_kind"],"layout_version"?: number,"save_id"?: string | null,"slots_per_box"?: number,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "storages_save_fkey"
      columns: ["save_id","user_id"]
isOneToOne: false
      referencedRelation: "saves"
      referencedColumns: ["id","user_id"]
    }
                  ]
                },"transfer_sessions": {
                  Row: {
                    "created_at": string,"moves": NonNullable<Json>,"renames": NonNullable<Json>,"revision": number,"save_id": string,"storage_id": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"moves"?: NonNullable<Json>,"renames"?: NonNullable<Json>,"revision"?: number,"save_id": string,"storage_id": string,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "created_at"?: string,"moves"?: NonNullable<Json>,"renames"?: NonNullable<Json>,"revision"?: number,"save_id"?: string,"storage_id"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "transfer_sessions_save_id_fkey"
      columns: ["save_id"]
isOneToOne: true
      referencedRelation: "saves"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "transfer_sessions_storage_id_fkey"
      columns: ["storage_id"]
isOneToOne: false
      referencedRelation: "storages"
      referencedColumns: ["id"]
    }
                  ]
                },"version_groups": {
                  Row: {
                    "bank_compatible": boolean,"generation_id": number,"home_compatible": boolean,"id": number,"name": string,"parent_id": number | null,"short_name": string | null,"slug": string,"sort_order": number,"substitute_ball_id": number | null,"supports_saves": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "bank_compatible"?: boolean,"generation_id": number,"home_compatible"?: boolean,"id": number,"name": string,"parent_id"?: number | null,"short_name"?: string | null,"slug": string,"sort_order": number,"substitute_ball_id"?: number | null,"supports_saves"?: boolean
                  }
                  Update: {
                    "bank_compatible"?: boolean,"generation_id"?: number,"home_compatible"?: boolean,"id"?: number,"name"?: string,"parent_id"?: number | null,"short_name"?: string | null,"slug"?: string,"sort_order"?: number,"substitute_ball_id"?: number | null,"supports_saves"?: boolean
                  }
                  Relationships: [
                    {
      foreignKeyName: "version_groups_generation_id_fkey"
      columns: ["generation_id"]
isOneToOne: false
      referencedRelation: "generations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "version_groups_parent_id_fkey"
      columns: ["parent_id"]
isOneToOne: false
      referencedRelation: "version_groups"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "version_groups_substitute_ball_id_fkey"
      columns: ["substitute_ball_id"]
isOneToOne: false
      referencedRelation: "balls"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            "form_game_groups": {
                  Row: {
                    "form_id": number,"version_group_ids": (number)[] | null
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "game_forms_form_id_fkey"
      columns: ["form_id"]
isOneToOne: false
      referencedRelation: "forms"
      referencedColumns: ["id"]
    }
                  ]
                },"form_version_groups": {
                  Row: {
                    "form_id": number,"version_group_ids": (number)[] | null
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "pokedex_entry_forms_form_id_fkey"
      columns: ["form_id"]
isOneToOne: false
      referencedRelation: "forms"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Functions: {
            "apply_layout_draft":
{ Args: { "draft_id": string,"force"?: boolean }; Returns: string
                           },
"cancel_transfer_session":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"commit_transfer_session":
{ Args: { "expected_revision": number }; Returns: undefined
                           },
"create_layout_draft":
{ Args: { "draft_name": string,"target_storage_id": string }; Returns: {
              "base_layout_version": number,
"box_order": (string)[],
"created_at": string,
"id": string,
"name": string,
"placements": NonNullable<Json>,
"storage_id": string,
"updated_at": string,
"user_id": string
            }
                          SetofOptions: {
        from: "*"
        to: "layout_drafts"
        isOneToOne: true
        isSetofReturn: false
      } },
"export_backup":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"first_free_slot":
{ Args: { "storage": Database["public"]['Enums']["storage_kind"] }; Returns: {
              "box_id": string,"slot_index": number
            }[]
                           },
"form_in_game":
{ Args: { "target_form_id": number,"target_game_id": number }; Returns: boolean
                           },
"form_in_game_dex":
{ Args: { "target_form_id": number,"target_game_id": number }; Returns: boolean
                           },
"import_backup":
{ Args: { "backup": Json }; Returns: Json
                           },
"import_box_layout":
{ Args: { "listed_boxes": Json,"target_storage_id": string }; Returns: undefined
                           },
"move_pokemon":
{ Args: { "pokemon_id": string,"target_box_id": string,"target_slot": number }; Returns: undefined
                           },
"move_pokemon_group":
{ Args: { "placements": Json,"target_box_id": string }; Returns: undefined
                           },
"set_box_order":
{ Args: { "box_ids": (string)[],"target_storage_id": string }; Returns: undefined
                           },
"set_pokemon_positions":
{ Args: { "positions": Json }; Returns: undefined
                           },
"start_transfer_session":
{ Args: { "target_kind": Database["public"]['Enums']["storage_kind"],"target_save_id": string }; Returns: {
              "created_at": string,
"moves": NonNullable<Json>,
"renames": NonNullable<Json>,
"revision": number,
"save_id": string,
"storage_id": string,
"updated_at": string,
"user_id": string
            }
                          SetofOptions: {
        from: "*"
        to: "transfer_sessions"
        isOneToOne: true
        isSetofReturn: false
      } },
"trainer_id_fits":
{ Args: { "target_game_id": number,"trainer_id": string }; Returns: boolean
                           },
"trainer_id_other_name":
{ Args: { "target_id": string,"target_name": string,"target_user": string }; Returns: string
                           },
"trainer_name_limit":
{ Args: { "target_game_id": number }; Returns: number
                           },
"transfer_lock_check":
{ Args: { "first_box": string,"second_box": string }; Returns: undefined
                           },
"update_transfer_session":
{ Args: { "expected_revision": number,"new_moves": Json,"new_renames": Json }; Returns: number
                           }
          }
          Enums: {
            "dex_status": "seen"|"caught","form_gender": "male"|"female","form_kind": "default"|"regional"|"gender"|"alternate"|"cosmetic"|"held_item"|"battle_only"|"mega"|"gigantamax"|"unobtainable","game_platform": "gb"|"gbc"|"gba"|"gamecube"|"ds"|"3ds"|"switch"|"mobile","storage_kind": "home"|"bank"|"save"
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
            "dex_status": ["seen", "caught"],"form_gender": ["male", "female"],"form_kind": ["default", "regional", "gender", "alternate", "cosmetic", "held_item", "battle_only", "mega", "gigantamax", "unobtainable"],"game_platform": ["gb", "gbc", "gba", "gamecube", "ds", "3ds", "switch", "mobile"],"storage_kind": ["home", "bank", "save"]
          }
        }
} as const
