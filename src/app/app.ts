import { Component, signal, OnInit, OnDestroy } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { Navbar } from './components/navbar/navbar';
import { SocketService } from './services/socket.service';
import { NotificationComponent } from './components/notification/notification';
import { HttpClientModule, HTTP_INTERCEPTORS } from '@angular/common/http';
import { AuthInterceptor } from './interceptors/auth.interceptor';


@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, Navbar, NotificationComponent],
  templateUrl: './app.html',
  styleUrl: './app.css'
})

export class App implements OnInit, OnDestroy {

  protected readonly title = signal('creator-space');
   protected readonly socketConnected = signal(false); // Add signal for reactivity

  constructor(private socketService: SocketService){}

  ngOnInit() {
    // Socket är redan ansluten via servicens constructor
    console.log('📡 App started - Socket.IO ready');

     // Set initial connection status
    this.socketConnected.set(this.socketService.isConnected());
    
    // Listen to connection changes (if you want real-time updates)
    this.socketService.onConnectionChange().subscribe(connected => {
      this.socketConnected.set(connected);
    });

  }

  ngOnDestroy() {
    // Städa upp socket-anslutning när app stängs
    this.socketService.disconnect();
  }

   
}
