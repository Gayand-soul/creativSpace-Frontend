import { environment } from '../../../environments/environment';
import { Component, OnInit, signal, OnDestroy, inject} from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute } from '@angular/router';
import { EquipmentService } from '../../services/equipment.service';
import { Equipment } from '../../models/equipment.model';
import { SocketService } from '../../services/socket.service';
import { Subscription, firstValueFrom } from 'rxjs';
import { CartIconComponent } from '../../components/cart-icon/cart-icon';
import { NotificationService } from '../../services/notification.service';
import { CartService } from '../../services/cart.service';



interface LightItem {
  id: string;
  image: string;
  title: string;
  description: string;
  artNr: string;
  available: boolean;
  pricePerHour: number;
  pricePerDay: number;    // original daily price for cart
  category: string;
  bookedDates: string[];        // ← lagrar bokade datum för denna produkt
  equip_id?: string;
}

interface CalendarDay {
  date: Date;
  dateStr: string;
  day: number;
  isCurrentMonth: boolean;
  isBooked: boolean;
  isSelected: boolean;
  isPast: boolean;
}

@Component({
  selector: 'app-lights',
  standalone: true,
  imports: [CommonModule, CartIconComponent],
  templateUrl: './lights.html',
  styleUrl: './lights.css',
})

export class Lights implements OnInit, OnDestroy {
  isLoading = signal<boolean>(true);
  lightItems = signal<LightItem[]>([]);
  activeFilters: any = {};
  selectedItem: LightItem | null = null;
  selectedDates: CalendarDay[] = [];
  isImageZoomed: boolean = false;
  currentMonth: Date = new Date();
  calendarDays: CalendarDay[] = [];
  weekdays: string[] = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

  private socketSubscriptions: Subscription[] = [];

  private cartService = inject(CartService);

  showModal = signal(false);
  modalMessage = signal('');

  public PLACEHOLDER = 'data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' width=\'200\' height=\'200\' viewBox=\'0 0 200 200\'%3E%3Crect width=\'200\' height=\'200\' fill=\'%23f0f0f0\'/%3E%3Ctext x=\'50\' y=\'115\' font-family=\'Arial\' font-size=\'14\' fill=\'%23999\'%3EI%3C/text%3E%3C/svg%3E';

  constructor(
    private equipmentService: EquipmentService,
    public route: ActivatedRoute,
    private socketService: SocketService,
    private notificationService: NotificationService
  ) {}

  ngOnInit(): void {
    this.setupSocketListeners();
    this.route.queryParams.subscribe(params => {
      this.activeFilters = params;
      this.loadLights();
    });
  }

  private setupSocketListeners(): void {
    console.log("💡 Lights - startar socket-lyssnare");

    this.socketSubscriptions.push(
      this.socketService.onBookingCreated().subscribe(data => {
        console.log("🔔 Lights fick booking-created:", data);
        if (data.type === 'equipment' && this.isRelevantBooking(data)) {
          this.notificationService.info(`Ny bokning: ${data.message}`, 5000);
          this.refreshData();
        }
      })
    );

    this.socketSubscriptions.push(
      this.socketService.onBookingUpdated().subscribe(data => {
        console.log("🔄 Lights fick booking-updated:", data);
        if (data.type === 'equipment' && this.isRelevantBooking(data)) {
          this.notificationService.info(`Bokning uppdaterad: ${data.message}`, 5000);
          this.refreshData();
        }
      })
    );

    this.socketSubscriptions.push(
      this.socketService.onBookingDeleted().subscribe(data => {
        console.log("🗑️ Lights fick booking-deleted:", data);
        if (data.type === 'equipment' && this.isRelevantBooking(data)) {
          this.notificationService.info(`Bokning borttagen`, 5000);
          this.refreshData();
        }
      })
    );

    this.socketSubscriptions.push(
      this.socketService.onEquipmentUpdate().subscribe(data => {
        console.log("📦 Lights fick equipment-updated:", data);
        if (data.equipment?.category === 'Lights') {
          this.notificationService.info(`Utrustning uppdaterad: ${data.equipment.name}`, 5000);
          this.refreshData();
        }
      })
    );
  }

  private isRelevantBooking(data: any): boolean {
    const currentProducts = this.lightItems();
    if (data.booking?.category === 'Lights') return true;
    if (data.booking?.equipment?.category === 'Lights') return true;
    if (data.booking?.equipment_id) {
      return currentProducts.some(p => p.equip_id === data.booking.equipment_id);
    }
    return false;
  }

  private refreshData(): void {
    console.log("🔄 Lights - laddar om data efter notis");
    this.loadLights();
  }

  ngOnDestroy(): void {
    console.log("💡 Lights - stänger ner socket-prenumerationer");
    this.socketSubscriptions.forEach(sub => sub.unsubscribe());
  }

  private loadLights(): void {
    this.isLoading.set(true);
    this.equipmentService.getAllEquipment().subscribe({
      next: (data: Equipment[]) => {
        console.log("📦 Lights data från backend:", data.length, "items");
        
        const mappedLights = data
          .filter(item => item.category === 'Lights')
          .map((item, index) => {
            const baseUrl = environment.backendUrl;
            let imageUrl = this.PLACEHOLDER;
            if (item.main_image) {
              const cleanPath = item.main_image.replace(/^\/+/, '');
              imageUrl = `${baseUrl}/${cleanPath}`;
            } else if (item.thumbnails && item.thumbnails.length > 0) {
              const cleanThumbPath = item.thumbnails[0].replace(/^\/+/, '');
              imageUrl = `${baseUrl}/${cleanThumbPath}`;
            }
            
            const pricePerDay = Number(item.price_per_day) || 0;
            const pricePerHour = item.price_per_day 
              ? Math.round(Number(item.price_per_day) / 24) 
              : 0;
            
            return {
              id: `LIGHT-${index + 1}`,
              equip_id: item.equip_id,
              image: imageUrl,
              title: item.name,
              description: item.description || 'No description available',
              artNr: item.art_nr || `ART-${index + 1}`,
              available: item.quantity > 0,
              pricePerHour: pricePerHour,
              pricePerDay: pricePerDay,        // for cart
              category: item.category,
              bookedDates: []                     // ← börja med tom array
            };
          });
        
        let filteredLights = mappedLights;
        if (this.activeFilters['minPrice']) {
          const minPrice = Number(this.activeFilters['minPrice']);
          filteredLights = filteredLights.filter(l => l.pricePerHour >= minPrice);
        }
        if (this.activeFilters['maxPrice']) {
          const maxPrice = Number(this.activeFilters['maxPrice']);
          filteredLights = filteredLights.filter(l => l.pricePerHour <= maxPrice);
        }
        if (this.activeFilters['search']) {
          const searchTerm = this.activeFilters['search'].toLowerCase();
          filteredLights = filteredLights.filter(l => 
            l.title.toLowerCase().includes(searchTerm) || 
            l.description.toLowerCase().includes(searchTerm)
          );
        }
        
        this.lightItems.set(filteredLights);
        this.isLoading.set(false);
        
        
        // 🔥 När produkterna är laddade, hämta bokningar för varje
        this.loadBookedDates();
      },
      error: (err) => {
        console.error("❌ Fel vid hämtning av data:", err);
        this.isLoading.set(false);
      }
    });
  }

  // 🔥 Hämtar bokningar i batcher och uppdaterar varje produkt
  private async loadBookedDates(): Promise<void> {
    const currentItems = this.lightItems();
    const batchSize = 3;

    for (let i = 0; i < currentItems.length; i += batchSize) {
      const batch = currentItems.slice(i, i + batchSize);

      const promises = batch.map(async light => {
        try {
          const bookings: any[] = await firstValueFrom(
            this.equipmentService.getEquipmentBookings(light.equip_id!)
          );

          const bookedDates = this.extractBookedDates(bookings);

          // Uppdatera light-objektet i signalen
          this.lightItems.update(items => 
            items.map(item => 
              item.id === light.id ? { ...item, bookedDates } : item
            )
          );

          console.log(`📅 Bokade datum för ${light.title}:`, bookedDates);
        } catch (err) {
          console.error(`❌ Kunde inte hämta bokningar för ${light.title}:`, err);
        }
      });

      await Promise.all(promises);

      if (i + batchSize < currentItems.length) {
        await new Promise(resolve => setTimeout(resolve, 500));
      }
    }
  }

  // Hjälpmetod för att extrahera datum
  private extractBookedDates(bookings: any[]): string[] {
    return bookings.map(booking => {
      const start = new Date(booking.start_time);
      const end = new Date(booking.end_time);
      const dates: string[] = [];
      for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
        dates.push(this.formatDate(d));
      }
      return dates;
    }).flat();
  }

  // 🔥 Uppdatera filter (används troligen i mall)
  updateFilter(filterName: string, value: any): void {
    const queryParams = { ...this.activeFilters, [filterName]: value };
    if (value === null || value === '' || value === undefined) {
      delete queryParams[filterName];
    }
    console.log('Filter uppdaterat:', queryParams);
  }

  // Öppna detaljvy i modal
  openDetailView(item: LightItem): void {
    this.selectedItem = item;
    this.selectedDates = [];
    this.generateCalendar();
  }

  // Stäng modal
  closeDetailView(): void {
    this.selectedItem = null;
    this.selectedDates = [];
    this.isImageZoomed = false;
  }

  // Toggle zoom på bild
  toggleImageZoom(): void {
    this.isImageZoomed = !this.isImageZoomed;
  }

  // Generera kalenderdagar – använder selectedItem.bookedDates
  generateCalendar(): void {
    if (!this.selectedItem) return;

    const year = this.currentMonth.getFullYear();
    const month = this.currentMonth.getMonth();
    
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    
    let startDay = firstDay.getDay() - 1;
    if (startDay === -1) startDay = 6;
    
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    this.calendarDays = [];
    
    // Fyll i dagar från föregående månad
    for (let i = 0; i < startDay; i++) {
      this.calendarDays.push({
        date: new Date(year, month, -startDay + i + 1),
        dateStr: '',
        day: 0,
        isCurrentMonth: false,
        isBooked: false,
        isSelected: false,
        isPast: false
      });
    }
    
    // Nuvarande månads dagar
    for (let day = 1; day <= lastDay.getDate(); day++) {
      const date = new Date(year, month, day);
      date.setHours(0, 0, 0, 0);
      const dateStr = this.formatDate(date);
      
      this.calendarDays.push({
        date: date,
        dateStr: dateStr,
        day: day,
        isCurrentMonth: true,
        isBooked: this.selectedItem!.bookedDates.includes(dateStr),
        isSelected: false,
        isPast: date < today
      });
    }
    
    // Fyll i dagar från nästa månad för att få 42 rutor (6 veckor)
    const remainingDays = 42 - this.calendarDays.length;
    for (let i = 1; i <= remainingDays; i++) {
      this.calendarDays.push({
        date: new Date(year, month + 1, i),
        dateStr: '',
        day: 0,
        isCurrentMonth: false,
        isBooked: false,
        isSelected: false,
        isPast: false
      });
    }
  }

  // Ändra månad
  previousMonth(): void {
    this.currentMonth = new Date(this.currentMonth.getFullYear(), this.currentMonth.getMonth() - 1, 1);
    this.generateCalendar();
  }

  nextMonth(): void {
    this.currentMonth = new Date(this.currentMonth.getFullYear(), this.currentMonth.getMonth() + 1, 1);
    this.generateCalendar();
  }

  // Hämta månadsnamn
  getMonthName(): string {
    return this.currentMonth.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  }

  // Välj/avvälj datum
  toggleDate(day: CalendarDay): void {
    if (!day.isCurrentMonth || day.isBooked || day.isPast) {
      return;
    }
    
    day.isSelected = !day.isSelected;
    
    if (day.isSelected) {
      this.selectedDates.push(day);
    } else {
      this.selectedDates = this.selectedDates.filter(d => d.dateStr !== day.dateStr);
    }
  }

  // Formatera datum (YYYY-MM-DD)
  formatDate(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  // Beräkna totalpris
  getTotalPrice(): number {
    if (!this.selectedItem) return 0;
    return this.selectedDates.length * 24 * this.selectedItem.pricePerHour;
  }

  // Lägg i varukorg LightItem
addToCart(item: LightItem): void {
  if (!item.available || this.selectedDates.length === 0) return;

  const selectedDays = this.selectedDates.length;
  const startDate = new Date(this.selectedDates[0].date);
  
  // Ensure endDate > startDate
  let endDate: Date;
  if (selectedDays === 1) {
    endDate = new Date(startDate);
  
    endDate.setDate(endDate.getDate() + 1);
  } else {
    endDate = new Date(this.selectedDates[selectedDays - 1].date);
  }

  // Calculate total price
  const totalPrice = item.pricePerDay * selectedDays;

  const cartItem = {
    equipmentId: Number(item.id),
    equipmentUuid: item.equip_id ?? String(item.id),
    equipmentName: item.title,
    pricePerDay: item.pricePerDay,
    selectedDays: selectedDays,
    startDate: startDate,
    endDate: endDate,
    type: 'equipment' as const
  };

  this.cartService.addToCart(cartItem);
  
    // Stäng detaljvyn
    this.closeDetailView();
  }

  // Hjälpmetod för att hämta aktuell kategori
  getCurrentCategory(): string {
    return this.route.snapshot.queryParams['category'] || 'Lights';
  }
}