
import { Injectable } from "@angular/core";
import { BehaviorSubject, Observable } from "rxjs";


//Interface för en notis
export interface Notification {
    message: string;
    type: 'success' | 'error' | 'warning' | 'info'; //typ av notis
    duration?: number; //tid i ms, = = permanent
    id?: number;
    action?: {
        label: string;
        callback: () => void;
    };
}

@Injectable({
    providedIn: 'root'
})

export class NotificationService {

    //BehaviorSubject håller koll på aktiva notiser
    private notificationsSubject = new BehaviorSubject<Notification[]>([]);
    public notifications$ = this.notificationsSubject.asObservable();

    //Räknare för att generera unika IDn vid varje notis
    private notificationIdCounter = 0;
    private timeoutMap = new Map<number, any>(); // För att hålla koll på timers

    constructor(){}

 // Här är metoder för att visa, gömma, ta bort notiser:
  /* show() - visa en notis, sätter timer- försvinna automatiskt*/
  show(notification: Notification): number {

    //generera ett unikt ID
    const id = ++this.notificationIdCounter;
    const notificationWithId = { ...notification, id };

    //Hämta nuvarande notiser och lägg till den nya
    const currentNotifications = this.notificationsSubject.value;
    this.notificationsSubject.next([...currentNotifications, notificationWithId]);

    //Sätt timer om duration är angiven. (och inte 0)
    if(notification.duration && notification.duration > 0 ){
        const timeout = setTimeout( () => {
            this.hide(id);
        }, notification.duration);

        //Spara timeout så vi kan rensa den vid behov
        this.timeoutMap.set(id, timeout);
    }

    return id; //Returnera ID så man kan ta bort den manuellt vid behov.
  }

   /**
   * Ta bort en specifik notis
   */
  hide(id: number): void {

    //rensa timeout om den finns
    if(this.timeoutMap.has(id)){
        clearTimeout(this.timeoutMap.get(id));
        this.timeoutMap.delete(id);
    }

    //Filtrera bort notisen med matchande ID
    const currentNotifications = this.notificationsSubject.value;
    const updatedNotifications = currentNotifications.filter(n => n.id !== id);
    this.notificationsSubject.next(updatedNotifications);

  }

  /**
   * Ta bort alla notiser
   */
  clearAll(): void {
    // Rensa alla timers
    this.timeoutMap.forEach((timeout) => {
      clearTimeout(timeout);
    });
    this.timeoutMap.clear();
    
    // Töm notis-listan
    this.notificationsSubject.next([]);
  }
   
  // - success(), error(), warning(), info() - hjälpmetoder

/**
 * Visa en success-notis (grön)
*/
    success(message: string, duration: number = 3000, action?: { label: string; callback: () => void }): number {
        return this.show({
            message,
            type: 'success',
            duration,
            action
        });
    }

   /**
 * Visa en error-notis (röd)
 */
    error(message: string, duration: number = 5000, action?: { label: string; callback: () => void }): number {
    return this.show({
        message,
        type: 'error',
        duration,
        action
     });
    }
   /**
 * Visa en warning-notis (gul/orange)
 */
    // Se till att din kod ser exakt ut så här:
   warning(message: string, duration: number = 4000, action?: { label: string; callback: () => void }): number {
  return this.show({
        message: message,
        type: 'warning',
        duration: duration,
        action: action
        });
  }

/**
 * Visa en info-notis (blå)
 */
    info(message: string, duration: number = 3000, action?: { label: string; callback: () => void }): number {
        return this.show({
            message,
            type: 'info',
            duration,
            action
        });
    }

    /**
 * Visa en notis som inte försvinner automatiskt (kräver användarinteraktion)
 */
    persistent(message: string, type: 'success' | 'error' | 'warning' | 'info' = 'info', action?: { label: string; callback: () => void }): number {
        return this.show({
            message,
            type,
            duration: 0, // 0 = permanent
            action
        });
    }
}
















 


