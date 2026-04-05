

//Grund för varje artikel i varukorgen
export interface CartItem {
    id: string;
    equipmentId: number;
    equipmentName: string;
    equipmentUuid: string;           // <--  // NEW: actual UUID from backend
    pricePerDay: number;
    selectedDays: number;
    startDate: Date;
    endDate: Date;
    totalPrice: number; // (pricePerDay * selectedDays)
    image?: string;
    type: 'equipment' | 'studio';  

}

export interface Cart {
    items: CartItem[]
    subtotal: number //summa av alla totalPrice
    vat: number     //  (25% av subtotal)
    total: number    // (subtotal + vat)
    itemCount: number  //(antal unika items)
    createdAt: Date
    updatedAt: Date
}

