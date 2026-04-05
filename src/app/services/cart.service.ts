
import { Injectable, signal, computed, effect } from '@angular/core';
import { Cart, CartItem } from '../models/cart.interface';
import { NotificationService } from './notification.service';



@Injectable ({
    providedIn: 'root'
})

export class CartService {

    // 1. Signals för att hålla tillståndet
    private cartItems = signal<CartItem[]>([]);

    // 2. Computed signal för hela varukorgen + uträkningar
    public cart = computed(() => {
        const items = this.cartItems();
            // Räkna ut subtotal (summa av alla totalPrice)
        const subtotal = items.reduce((sum, item) => sum + item.totalPrice, 0);
        
        // Räkna ut moms (25%)
        const vat = subtotal * 0.25;
        
        // Räkna ut total (subtotal + moms)
        const total = subtotal + vat;

         // Skapa cart-objekt
        const cart: Cart = {
            items: [...items],
            subtotal,
            vat,
            total,
            itemCount: items.length,
            createdAt: new Date(),  // TODO: Spara riktigt datum
            updatedAt: new Date()    // TODO: Uppdatera vid ändringar
        };
    return cart;

    });

    constructor(private notificationService: NotificationService){

        // 3. Ladda sparad varukorg när servicen startar
        this.loadFromLocalStorage();

        // 4. Spara till localStorage när varukorgen ändras
        effect(() => {
            const currentCart = this.cart();
            this.saveToLocalStorage(currentCart);
        });
    }

    // 5. Hjälpmetod= generera unikt ID(för varje rad i varukorgen)
    //riktiga ID får jag ef ordern är skapad från databasen.
    private generateId(): string {
        return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    }

    // 6. Spara till localStorage
    private saveToLocalStorage(cart: Cart): void {
        localStorage.setItem('cart', JSON.stringify(cart));
    }

    // 7. Ladda från localStorage
    private loadFromLocalStorage(): void {
        const savedCart = localStorage.getItem('cart');
        if (savedCart) {
            try {
                const cart: Cart = JSON.parse(savedCart);
                this.cartItems.set(cart.items);
            } catch (e) {
                console.error('Kunde inte ladda varukorg:', e);
            }
        }
    }

    /**
 * Lägg till en artikel i varukorgen
 */
    addToCart(item: Omit<CartItem, 'id' | 'totalPrice'> & { equipmentUuid: string }): void {
        // 1. Beräkna totalPrice för artikeln
        const totalPrice = item.pricePerDay * item.selectedDays;
        
        // 2. Skapa komplett item med ID och totalPrice
        const newItem: CartItem = {
            ...item,
            id: this.generateId(),
            totalPrice: totalPrice,
            equipmentUuid: item.equipmentUuid   // must be string
        };
        // 3. Lägg till i varukorgen
        this.cartItems.update(items => [...items, newItem]);
        
        // 4. Visa bekräftelse (kopplas notifiering)
        this.notificationService.success(`${newItem.equipmentName} added to cart`,
            3000,
            {
               label: 'Visa varukorg',
               callback: () => {
                // Här kan du navigera till varukorgen
                    // this.router.navigate(['/cart']);
               } 
            }
        );
       
    }

    /**
 * Ta bort en artikel från varukorgen
 */
    removeFromCart(itemId: string): void {

        const itemToRemove = this.cartItems().find(item => item.id === itemId);

        this.cartItems.update(items => 
            items.filter(item => item.id !== itemId)
        );
        if(itemToRemove){
            this.notificationService.info(  `🗑️ ${itemToRemove.equipmentName} togs bort`, 2000);
        }
    }

    
/**
 * Uppdatera antal dagar för en artikel
 */
    updateDays(itemId: string, newSelectedDays: number): void {

        const currentItem = this.cartItems().find(item => item.id === itemId);

         // Bara uppdatera och notifiera om det faktiskt är en ändring
        if (currentItem && currentItem.selectedDays !== newSelectedDays) {
            this.cartItems.update(items => 
                items.map(item => {
                    if (item.id === itemId) {
                        const newTotalPrice = item.pricePerDay * newSelectedDays;
                        return {
                            ...item,
                            selectedDays: newSelectedDays,
                            totalPrice: newTotalPrice,
                            endDate: new Date(item.startDate.getTime() + newSelectedDays * 24 * 60 * 60 * 1000)
                        };
                    }
                    return item;
                })
            );
            
            this.notificationService.success('📅 Antal dagar uppdaterat', 1500);
        }
    }

/**
 * Töm hela varukorgen
 */
    clearCart(): void {
        this.cartItems.set([]);
        this.notificationService.warning('🛒 Varukorgen tömdes', 3000);
    }

/**
 * Hämta antal items i varukorgen (för badge)
 */
    getItemCount(): number {
        return this.cartItems().length;
    }

/**
 * Kontrollera om en utrustning redan finns i varukorgen (för att undvika dubletter)
 */
    isInCart(equipmentId: number): boolean {
        return this.cartItems().some(item => item.equipmentId === equipmentId);
    }


}