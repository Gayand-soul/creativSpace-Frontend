import { Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { CartService } from '../../services/cart.service';



@Component({
  selector: 'app-cart',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './cart.html',
  styleUrl: './cart.css',
})

export class Cart {

  private cartService = inject(CartService);
  private router = inject(Router);

  //hämta cart-data från service
  protected cart = this.cartService.cart;

  // Uppdatera antal dagar för en artikel
  updateDays(itemId: string, newDays: number): void {
    if (newDays > 0) {
      this.cartService.updateDays(itemId, newDays);
    }
  }

  // Ta bort artikel från varukorgen
  removeItem(itemId: string): void {
    this.cartService.removeFromCart(itemId);
  }

   // Töm hela varukorgen (med bekräftelse)
  clearCart(): void {
    
      this.cartService.clearCart();
    
  }

  // Navigera tillbaka till utrustningslistan
  continueShopping(): void {
    this.router.navigate(['/gear']);
  }

  // Gå till betalningssidan
  goToCheckout(): void {
    if (this.cart().items.length > 0) {
      this.router.navigate(['/checkout']);
    }
  }

  // Formatera datum
  formatDate(date: Date): string {
    return new Date(date).toLocaleDateString('sv-SE');
  }

}
