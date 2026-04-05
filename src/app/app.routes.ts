import { Routes } from '@angular/router';
import { Login } from './pages/auth/login/login';
import { Signup } from './pages/auth/signup/signup';
import { Home } from './pages/home/home';
import { Studio } from './pages/studio/studio';
import { Contact } from './pages/contact/contact';
import { Gear } from './pages/gear/gear';
import { Cameras } from './pages/cameras/cameras'; 
import { Lenses } from './pages/lenses/lenses';
import { Lights } from './pages/lights/lights';
import { Djsound } from './pages/djsound/djsound';
import { Drones } from './pages/drones/drones';
import { TestErrorComponentTs } from './components/test-error.component.ts/test-error.component.ts';
import { Cart } from './components/cart/cart';
import { Checkout } from './pages/checkout/checkout';
import { OrderConfirmation } from './pages/order-confirmation/order-confirmation';
import { MyBookings } from './pages/my-bookings/my-bookings';
import { AuthGuard } from './guards/auth.guard';
import { Admin } from './pages/admin/admin';
import { AdminGuard }   from './guards/admin.guard';


export const routes: Routes = [
    { 
        path: '', 
        component: Home, 
        pathMatch: 'full' 
    },
    { 
        path: 'studio', 
        component: Studio 
    },
    { 
        path: 'gear', 
        component: Gear
    },
    {
        path: 'cart',
        component: Cart
    },
    {
        path: 'checkout',
        component: Checkout
    },
    {
        path: 'order-confirmation',
        component: OrderConfirmation
    },
    {
        path: 'cameras',
        component: Cameras,
       
    },
    {
        path: 'cameras/360',
        component: Cameras,
        data: { category: '360 Camera' } // Filtrera på 360-kameror
    },
    {
        path: 'cameras/cinema',
        component: Cameras,
        data: { category: 'Cinema Camera' } // Filtrera på cinema-kameror
    },
    {
        path: 'lenses',
        component: Lenses,
        data: { category: 'Lenses' }

    },
    {
        path: 'lights',
        component: Lights,
        data: { category: 'Lights' }

    },
    {
        path: 'djsound',
        component: Djsound,
        data: { category: 'DJ & Sound' } // Detta gör att /djsound alltid visar bara djsound

    },
    {
        path: 'drones',
        component: Drones,
        data: { category: 'Drones' } // Detta gör att /drones alltid visar bara drönare
    },
    { 
        path: 'login', 
        component: Login 
    },
    {
         path: 'signup',
         component: Signup 
    },
    {
        path: 'contact',
        component: Contact
    },
    {
        path: 'my-bookings',
        loadComponent: () => import('./pages/my-bookings/my-bookings').then(m => m.MyBookings),
        canActivate: [AuthGuard]   // skyddad sida
    },
    {
        path: 'admin',
        loadComponent: () => import('./pages/admin/admin').then(m => m.Admin),
        canActivate: [AuthGuard, AdminGuard] 
    },
    { path: 'test-error', component: TestErrorComponentTs },
    // 404 redirect
    { 
        path: '**', 
        redirectTo: '' 
    }
];