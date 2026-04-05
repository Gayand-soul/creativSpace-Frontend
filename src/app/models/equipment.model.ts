
// src/app/models/equipment.model.ts

/**
 * Gemensam modell för ALL utrustning
 * Används av: cameras, drones, lenses, lights, gear
 */
export interface Equipment {
  // Grundläggande fält från databasen
  equip_id: string;
  name: string;
  description: string;
  category: string;        // 'Camera', 'Lens', 'Light', 'Drone', 'Audio', 'Accessory'
  price_per_day: number;
  quantity: number;
  is_active: boolean;
  created_at: string;
  art_nr?: string;         // Valfritt artikelnummer
  
  // Bildfält (från JOIN med images)
  main_image?: string | null;
  thumbnails?: string[];
}

/**
 * Skapa ny utrustning (admin)
 */
export interface CreateEquipmentDto {
  name: string;
  description?: string;
  category: string;
  price_per_day: number;
  quantity: number;
  art_nr?: string;
}

/**
 * Uppdatera utrustning (admin)
 */
export type UpdateEquipmentDto = Partial<CreateEquipmentDto>;