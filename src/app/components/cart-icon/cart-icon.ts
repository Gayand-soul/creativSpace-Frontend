
import { Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { CartService } from '../../services/cart.service';




@Component({
  selector: 'app-cart-icon',
  standalone: true,
  imports: [],
  templateUrl: './cart-icon.html',
  styleUrl: './cart-icon.css',
})


export class CartIconComponent {

  private cartService = inject(CartService);
  private router = inject(Router);

  // Hämta cart-signalen från servicen
  protected cart = this.cartService.cart;

  // Gå till varukorgssidan
  goToCart(): void {
    this.router.navigate(['/cart']);
  }

  // Tooltip-text baserat på antal items
  get tooltipText(): string {
    const count = this.cart().itemCount;
    if (count === 0) return 'Varukorgen är tom';
    if (count === 1) return '1 artikel i varukorgen';
    return `${count} artiklar i varukorgen`;
  }

}
