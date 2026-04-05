import { ChangeDetectionStrategy, Component } from '@angular/core';
import { Observable } from 'rxjs';
import { Notification, NotificationService } from '../../services/notification.service';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-notification',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './notification.html',
  styleUrls: ['./notification.css'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class NotificationComponent {
  // Deklarera som Observable, tilldelas i konstruktorn
  notifications$: Observable<Notification[]>;

  constructor(private notificationService: NotificationService) {
    // Tilldela här – då är notificationService tillgänglig
    this.notifications$ = this.notificationService.notifications$;
  }

  removeNotification(id: number): void {
    this.notificationService.hide(id);
  }

  getNotificationClass(type: string): string {
    switch (type) {
      case 'success': return 'notification-success';
      case 'error': return 'notification-error';
      case 'warning': return 'notification-warning';
      case 'info': return 'notification-info';
      default: return 'notification-info';
    }
  }
}