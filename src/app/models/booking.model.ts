


export type BookingStatus = 'upcoming' | 'ongoing' | 'completed' | 'cancelled';

export interface Booking {
  id: number;
  itemName: string;
  itemType: 'Camera' | 'Lens' | 'Drone' | 'Studio' | 'Lights' | 'DJ_Sound_System' | 'Accessory'; 
  startDate: string;
  endDate: string;
  price: number;
  status: BookingStatus;
}
