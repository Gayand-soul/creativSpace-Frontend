import { environment } from '../../../environments/environment';
import { Component, OnInit, signal, OnDestroy, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute } from '@angular/router';
import { EquipmentService } from '../../services/equipment.service';
import { SocketService } from '../../services/socket.service';
import { Subscription } from 'rxjs';
import { Equipment } from '../../models/equipment.model';
import { CartIconComponent } from '../../components/cart-icon/cart-icon';
import { CartService } from '../../services/cart.service';
import { NotificationService } from '../../services/notification.service';
import { firstValueFrom } from 'rxjs'; 



interface CameraProduct {
  id: number;
  equip_id: string;
  title: string;
  description: string;
  artNr: string;
  available: boolean;
  pricePerDay: number;
  mainImage: string;
  thumbnails: string[];
  category: string;
}

// Calendar-related interfaces
interface CalendarDay {
  dayNumber: number;
  date: Date;
  isCurrentMonth: boolean;
  status: 'available' | 'selected' | 'booked' | 'disabled';
}

@Component({
  selector: 'app-cameras',
  standalone: true,
  imports: [CommonModule, CartIconComponent],
  templateUrl: './cameras.html',
  styleUrl: './cameras.css',
})


export class Cameras implements OnInit, OnDestroy {

  // Använd signal för reaktivitet
  isLoading = signal<boolean>(true);
  cameras = signal<CameraProduct[]>([]);
  selectedImages: { [key: number]: string } = {};

  // Kalender-relaterade properties
  weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  currentMonth: { [key: number]: Date } = {};
  selectedDatesMap: { [key: number]: Set<string> } = {};
  bookedDatesMap: { [key: number]: string[] } = {};
  calendarDaysMap: { [key: number]: CalendarDay[] } = {};

  // 🔥🔥🔥 SOCKET PROPERTIES 🔥🔥🔥
  private socketSubscriptions: Subscription[] = [];
  notification: string | null = null;

  // Placeholder som data-URL (ingen fil behövs)
  private PLACEHOLDER = 'data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' width=\'200\' height=\'200\' viewBox=\'0 0 200 200\'%3E%3Crect width=\'200\' height=\'200\' fill=\'%23f0f0f0\'/%3E%3Ctext x=\'50\' y=\'115\' font-family=\'Arial\' font-size=\'14\' fill=\'%23999\'%3EI%3C/text%3E%3C/svg%3E';

  // Injicera CartService
  private cartService = inject(CartService); 

  constructor(
    public route: ActivatedRoute,
    private equipmentService: EquipmentService,
    private socketService: SocketService,
    private notificationService: NotificationService
  ) {}

  ngOnInit(): void {
    this.setupSocketListeners();

    const categoryFromData = this.route.snapshot.data['category'];
    
    this.route.queryParams.subscribe(params => {
      const category = params['category'] || categoryFromData;
    
      console.log("Cameras - kategori från URL:", params['category']);
      console.log("Cameras - kategori från route data:", categoryFromData);
      console.log("Cameras - slutlig kategori:", category);

      this.loadCameras(category);
    });
  }

  private loadCameras(category: string): void {
    this.isLoading.set(true);

    this.equipmentService.getAllEquipment().subscribe({
      next: (data: Equipment[]) => {
        console.log("📦 RAW DATA FROM BACKEND (Cameras):", data.length, "items");

        const mapped = data.map((item, index) => {
          const baseUrl = environment.backendUrl;
          
          let pricePerDay = 0;
          if (item.price_per_day) {
            pricePerDay = Number(item.price_per_day);
          }
          
          // 🔥🔥🔥 FÖRBÄTTRAD BILDHANTERING 🔥🔥🔥
          let mainImageUrl = this.PLACEHOLDER;
          let thumbnailsUrls: string[] = [];

          // Steg 1: Försök med thumbnails först (från databasen)
          if (item.thumbnails && Array.isArray(item.thumbnails) && item.thumbnails.length > 0) {
            
            // Skapa fullständiga URL:er för alla thumbnails
            thumbnailsUrls = item.thumbnails.map((thumb: string) => {
              const cleanThumbPath = thumb.replace(/^\/+/, '');
              return `${baseUrl}/${cleanThumbPath}`;
            });

            // Använd första thumbnail som main image
            mainImageUrl = thumbnailsUrls[0];

            console.log(`Bilder för ${item.name}:`, {
              antal: thumbnailsUrls.length,
              första: mainImageUrl,
              alla: thumbnailsUrls
            });
          } 
          // Steg 2: Fallback till main_image om det finns
          else if (item.main_image) {
            const cleanPath = item.main_image.replace(/^\/+/, '');
            mainImageUrl = `${baseUrl}/${cleanPath}`;
            thumbnailsUrls = [mainImageUrl];
          } 
          // Steg 3: Ingen bild alls - använd placeholder
          else {
            thumbnailsUrls = [this.PLACEHOLDER];
          }

          return {
            id: index + 1,
            equip_id: item.equip_id,
            title: item.name,
            description: item.description || 'No description available',
            artNr: item.art_nr || `ART-${index + 1}`,
            available: item.quantity > 0,
            pricePerDay: pricePerDay,
            mainImage: mainImageUrl,
            thumbnails: thumbnailsUrls,
            category: item.category
          };
        });

        // Logga för att se att 360-kameror får rätt bilder
        const only360 = mapped.filter(p => p.category === '360 Camera');
        console.log("🎯 360 KAMEROR med bilder:", only360.map(cam => ({
          name: cam.title,
          mainImage: cam.mainImage,
          thumbnailsCount: cam.thumbnails.length
        })));

        console.log("📋 MAPPED DATA - alla kategorier:", mapped.map(m => ({ 
          title: m.title, 
          category: m.category,
          price: m.pricePerDay,
          hasImage: m.mainImage !== this.PLACEHOLDER,
          imageUrl: m.mainImage
        })));

        let filteredCameras = this.filterCamerasByCategory(mapped, category);

        this.cameras.set(filteredCameras);
        
        // 🔥🔥🔥 Initiera grundläggande properties för varje kamera
        this.cameras().forEach(item => {
          this.selectedImages[item.id] = item.mainImage;
          this.currentMonth[item.id] = new Date();
          this.selectedDatesMap[item.id] = new Set();
          this.bookedDatesMap[item.id] = []; // Börja med tom array

           // 🔥 Skapa kalendern direkt med tom bookedDatesMap
          this.updateCalendar(item.id);
        });

        // 🔥🔥🔥 Ladda riktiga bokningar från backend
        this.loadBookedDates();

        this.isLoading.set(false);
      
        this.cameras().forEach(item => {
          console.log(`   ${item.title}: ${item.mainImage}`);
          this.testImageLoad(item.mainImage, item.title);
        });
      },
      error: (err) => {
        console.error("❌ Failed to fetch equipment from backend:", err);
        this.isLoading.set(false);
      }
    });
  }

  // 🔥🔥🔥 NY METOD - HÄMTA BOKADE DATUM FRÅN BACKEND
  private async loadBookedDates(): Promise<void> {
  const currentCameras = this.cameras();
  //batchSize= antalet parallella anrop görs samtidigt. dela upp kamerorna grupp om 3.
  //varje grupp gör en parallell anrop.
  const batchSize = 3; // Justera efter behov (t.ex. 3 eller 5)

  for (let i = 0; i < currentCameras.length; i += batchSize) {
    const batch = currentCameras.slice(i, i + batchSize);

    // Skapa en promise för varje kamera i batchen
    const promises = batch.map(async camera => {
      try {
        const bookings: any[] = await firstValueFrom(
          this.equipmentService.getEquipmentBookings(camera.equip_id)
        );

        // Extrahera alla bokade datum 
        const bookedDates = this.extractBookedDates(bookings);

        // Spara och uppdatera kalendern
        this.bookedDatesMap[camera.id] = [...new Set(bookedDates)];
        this.updateCalendar(camera.id);

        console.log(`📅 Bokade datum för ${camera.title}:`, this.bookedDatesMap[camera.id]);
      } catch (err) {
        console.error(`❌ Kunde inte hämta bokningar för ${camera.title}:`, err);
      }
    });

    // Vänta på att hela batchen är klar
    await Promise.all(promises);

    // Pausa innan nästa batch (om det finns fler)
    if (i + batchSize < currentCameras.length) {
      await new Promise(resolve => setTimeout(resolve, 500));
    }
  }
}

//hjälpmetod för att extrahera datum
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


  private filterCamerasByCategory(mapped: CameraProduct[], category: string): CameraProduct[] {
    if (category) {
      let searchCategory = category;
      
      if (category.toLowerCase() === '360') {
        searchCategory = '360 Camera';
        console.log(`🔄 Mappade "360" till "${searchCategory}"`);
      } else if (category.toLowerCase() === 'cinema') {
        searchCategory = 'Cinema Camera';
        console.log(`🔄 Mappade "cinema" till "${searchCategory}"`);
      }
      
      const filtered = mapped.filter(item => {
        const match = item.category === searchCategory;
        console.log(`Jämför: "${item.category}" === "${searchCategory}" = ${match}`);
        return match;
      });
      
      console.log(`Filtrerade på kategori "${searchCategory}": ${filtered.length} items`);
      return filtered;
      
    } else {
      const filtered = mapped.filter(item => 
        item.category === '360 Camera' || item.category === 'Cinema Camera'
      );
      console.log("Visar alla kameror (360 och Cinema):", filtered.length, "items");
      return filtered;
    }
  }

  private setupSocketListeners(): void {
    console.log("📸 Camera - startar socket-lyssnare");

    this.socketSubscriptions.push(
      this.socketService.onBookingCreated().subscribe(data => {
        console.log("🔔 Camera fick booking-created:", data);
        
        if (data.type === 'equipment' && this.isRelevantBooking(data)) {
          this.showNotification(`Ny bokning: ${data.message}`);
          this.refreshData();
        }
      })
    );

    this.socketSubscriptions.push(
      this.socketService.onBookingUpdated().subscribe(data => {
        console.log("🔄 Camera fick booking-updated:", data);
        
        if (data.type === 'equipment' && this.isRelevantBooking(data)) {
          this.showNotification(`Bokning uppdaterad: ${data.message}`);
          this.refreshData();
        }
      })
    );

    this.socketSubscriptions.push(
      this.socketService.onBookingDeleted().subscribe(data => {
        console.log("🗑️ Camera fick booking-deleted:", data);
        
        if (data.type === 'equipment' && this.isRelevantBooking(data)) {
          this.showNotification(`Bokning borttagen`);
          this.refreshData();
        }
      })
    );

    this.socketSubscriptions.push(
      this.socketService.onEquipmentUpdate().subscribe(data => {
        console.log("📦 Camera fick equipment-updated:", data);
        if (data.equipment?.category === '360 Camera' || data.equipment?.category === 'Cinema Camera') {
          this.showNotification(`Utrustning uppdaterad: ${data.equipment.name}`);
          this.refreshData();
        }
      })
    );
  }

  private isRelevantBooking(data: any): boolean {
    const currentCameras = this.cameras();
    
    if (data.booking?.category === '360 Camera' || data.booking?.category === 'Cinema Camera') {
      return true;
    }
    
    if (data.booking?.equipment?.category === '360 Camera' || 
        data.booking?.equipment?.category === 'Cinema Camera') {
      return true;
    }
    
    if (data.booking?.equipment_id) {
      return currentCameras.some(p => p.equip_id === data.booking.equipment_id);
    }
    
    return false;
  }

  private refreshData(): void {
    console.log("🔄 Camera - laddar om data efter notis");
    const currentCategory = this.route.snapshot.queryParams['category'] || 
                            this.route.snapshot.data['category'];
    this.loadCameras(currentCategory);
  }

  private showNotification(message: string): void {

     // Använd NotificationService för att visa notisen
     this.notificationService.info(message, 5000);
  }

  ngOnDestroy(): void {
    console.log("📸 Camera - stänger ner socket-prenumerationer");
    this.socketSubscriptions.forEach(sub => sub.unsubscribe());
  }

  testImageLoad(url: string, label: string): void {
    const img = new Image();
    img.onload = () => console.log(`✅ ${label} - LADDADES OK`);
    img.onerror = () => console.warn(`⚠️ ${label} - kunde inte laddas: ${url}`);
    img.src = url;
  }

  onImageError(event: any, itemId: number): void {
    console.warn(`Image failed to load for product ${itemId}, using placeholder`);
    event.target.src = this.PLACEHOLDER;
    if (this.selectedImages[itemId] === event.target.src) {
      this.selectedImages[itemId] = this.PLACEHOLDER;
    }
  }

  selectImage(itemId: number, image: string): void {
    this.selectedImages[itemId] = image;

    const currentCameras = this.cameras();
    const index = currentCameras.findIndex(d => d.id === itemId);
    if (index === -1) return;

    const equipmentId = currentCameras[index].equip_id;

    this.equipmentService.getEquipmentById(equipmentId).subscribe({
      next: (updated: Equipment) => {
        const updatedCameras = [...currentCameras];
        const baseUrl = environment.backendUrl;
        
        updatedCameras[index] = {
          ...updatedCameras[index],
          title: updated.name,
          description: updated.description || 'No description available',
          artNr: updated.art_nr || `ART-${index + 1}`,
          pricePerDay: Number(updated.price_per_day),
          available: updated.quantity > 0,
          // 🔥 Uppdaterad bildhantering även här
          mainImage: updated.thumbnails?.length 
            ? `${baseUrl}/${updated.thumbnails[0].replace(/^\/+/, '')}`
            : (updated.main_image 
              ? `${baseUrl}/${updated.main_image.replace(/^\/+/, '')}` 
              : updatedCameras[index].mainImage),
          thumbnails: updated.thumbnails?.length 
            ? updated.thumbnails.map((t: string) => `${baseUrl}/${t.replace(/^\/+/, '')}`)
            : updatedCameras[index].thumbnails
        };

        this.cameras.set(updatedCameras);
        this.selectedImages[itemId] = updatedCameras[index].mainImage;
      },
      error: (err) => {
        console.error("Failed to fetch updated product:", err);
      }
    });
  }

  getMonthYear(itemId: number): string {
    const date = this.currentMonth[itemId];
    return date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  }

  previousMonth(itemId: number): void {
    const current = this.currentMonth[itemId];
    this.currentMonth[itemId] = new Date(current.getFullYear(), current.getMonth() - 1, 1);
    this.updateCalendar(itemId);
  }

  nextMonth(itemId: number): void {
    const current = this.currentMonth[itemId];
    this.currentMonth[itemId] = new Date(current.getFullYear(), current.getMonth() + 1, 1);
    this.updateCalendar(itemId);
  }

  getCalendarDays(itemId: number): CalendarDay[] {
    const current = this.currentMonth[itemId];
    const year = current.getFullYear();
    const month = current.getMonth();
    
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    
    let startDay = firstDay.getDay() - 1;
    if (startDay === -1) startDay = 6;
    
    const days: CalendarDay[] = [];
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    for (let i = 0; i < startDay; i++) {
      days.push({
        dayNumber: 0,
        date: new Date(year, month, 1),
        isCurrentMonth: false,
        status: 'disabled'
      });
    }
    
    for (let day = 1; day <= lastDay.getDate(); day++) {
      const date = new Date(year, month, day);
      date.setHours(0, 0, 0, 0);
      const dateString = this.formatDate(date);
      
      let status: 'available' | 'selected' | 'booked' | 'disabled' = 'available';
      
      if (date < today) {
        status = 'disabled';
      } else if (this.bookedDatesMap[itemId]?.includes(dateString)) {
        status = 'booked';
      } else if (this.selectedDatesMap[itemId]?.has(dateString)) {
        status = 'selected';
      }
      
      days.push({
        dayNumber: day,
        date: date,
        isCurrentMonth: true,
        status: status
      });
    }

    while (days.length % 7 !== 0 || days.length < 42) {
      days.push({
        dayNumber: 0,
        date: new Date(),
        isCurrentMonth: false,
        status: 'disabled'
      });
    }
    
    return days;
  }

  updateCalendar(itemId: number): void {
    this.calendarDaysMap[itemId] = this.getCalendarDays(itemId);
  }

  toggleDate(itemId: number, day: CalendarDay): void {
    if (!day.isCurrentMonth || day.status === 'booked' || day.status === 'disabled') {
      return;
    }
    
    const dateString = this.formatDate(day.date);
    
    if (this.selectedDatesMap[itemId].has(dateString)) {
      this.selectedDatesMap[itemId].delete(dateString);
      day.status = 'available';
    } else {
      this.selectedDatesMap[itemId].add(dateString);
      day.status = 'selected';
    }

    this.calendarDaysMap[itemId] = [...this.calendarDaysMap[itemId]];
  }

  formatDate(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  getSelectedDates(itemId: number): string[] {
    return Array.from(this.selectedDatesMap[itemId] || []).sort();
  }

  getTotalPrice(itemId: number): number {
    const currentCameras = this.cameras();
    const item = currentCameras.find(i => i.id === itemId);
    const selectedDays = this.getSelectedDates(itemId).length;
    return item ? item.pricePerDay * selectedDays : 0;
  }

  //ADD TO CART METHOD
  addToCart(item: CameraProduct): void {
  const selectedDates = this.getSelectedDates(item.id);
  
  if (selectedDates.length === 0) {
    alert('Please select dates first');
    return;
  }
  
  if (!item.available) return;

  const selectedDays = selectedDates.length;
  const startDate = new Date(selectedDates[0]);
  
  // 🔥 Fix: ensure endDate > startDate
  let endDate: Date;
  if (selectedDays === 1) {
    endDate = new Date(startDate);
    endDate.setDate(endDate.getDate() + 1);   // next day at same time
  } else {
    endDate = new Date(selectedDates[selectedDays - 1]);
  }

  const cartItem = {
    equipmentId: Number(item.equip_id),      // numeric ID (if needed)
    equipmentUuid: String(item.equip_id),    // 🔥 use actual UUID from backend
    equipmentName: item.title,
    pricePerDay: item.pricePerDay,
    selectedDays: selectedDays,
    startDate: startDate,
    endDate: endDate,
    type:'equipment' as const
  };
  
    this.cartService.addToCart(cartItem);
    console.log('✅ Added to cart:', cartItem);
  }
}