import { Component,  OnInit, inject,AfterViewInit, ViewChild, ElementRef, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AuthService } from '../../services/auth.service';
import { AdminService, AdminStats } from '../../services/admin.service';
import { FormsModule } from '@angular/forms';
import { Chart, registerables } from 'chart.js';
Chart.register(...registerables);
import { NotificationService } from '../../services/notification.service';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environments/environment';






@Component({
  selector: 'app-admin',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './admin.html',
  styleUrl: './admin.css',
})

export class Admin implements OnInit, AfterViewInit {

  //Injections
  private auth = inject(AuthService);
  private adminService = inject(AdminService);
  private notifService = inject(NotificationService);
  private http = inject(HttpClient);

  adminName = this.auth.currentUser()?.username || 'Admin';

  //Properties for Recent Booking table
  stats: AdminStats = {
    totalRevenue: 0,
    totalBookings: 0,
    pendingOrders: 0,
    cancelledOrders: 0
  };

  loading = true;
  recentBookings: any[] = [];
  filterRange: string = 'today'; // default filter
  loadingRecent = false;
  searchTerm: string = '';


  //Properties for Editable booking table
  editableBookings: any[] = [];
  editingBooking: any = null;
  selectedBookingIds: Set<string> = new Set();

  //Delete properties
  showDeleteConfirm = signal(false);
  pendingDeleteCount = 0;

  //Create Booking MODAL PROPERTY
 
  showCreateModal = signal(false);
  createLoading = false;
  availableUsers: any[] = [];         // 🔵 NEW: list of users from backend
  availableResources: any[] = [];     // 🔵 NEW: list of equipment or studios depending on type
  useManualCustomer = false;          // 🔵 NEW: toggle between dropdown and manual input

   // 🔵 NEW: form model for the new booking
   newBooking = {                     
    booking_type: 'equipment' as 'equipment' | 'studio',
    user_id: '',
    manual_name: '',
    manual_email: '',
    resource_id: '',
    start_date: '',
    end_date: '',
    quantity: 1
  };

  // For charts
  private barChart: Chart | null = null;
  private pieChart: Chart | null = null;

  @ViewChild('barChartCanvas') barChartCanvas!: ElementRef<HTMLCanvasElement>;
  @ViewChild('pieChartCanvas') pieChartCanvas!: ElementRef<HTMLCanvasElement>;

  //Hälsa 
   get greeting(): string {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good Morning';
    if (hour < 18) return 'Good Afternoon';
    return 'Good Evening';
  }

  //visa dagens datum = tex 2026-03-23
  today = new Date().toISOString().split('T')[0];

  ngOnInit(): void {
    this.loadStats();
    this.loadRecentBookings();
    this.loadChartData();
    this.loadUsers(); //🔵 NEW: load users on init so dropdown is ready
  }

   ngAfterViewInit(): void {
    // Will be called after view is rendered – we can init charts after data is loaded
    
    this.loadChartData();
    this.loadEditableBookings();
  }

  //ladda statistik-till Recent booking table
  loadStats() {
    this.loading = true;
    this.adminService.getStats().subscribe({
      next: (data) => {
        this.stats = data;
        this.loading = false;
      },
      error: (err) => {
        console.error('Error loading admin stats:', err);
        this.loading = false;
      }
    });
  }

  loadRecentBookings() {
    this.loadingRecent = true;
    this.adminService.getRecentBookings(this.filterRange).subscribe({
      next: (data) => {
        this.recentBookings = data;
        this.loadingRecent = false;
      },
      error: (err) => {
        console.error('Error loading recent bookings:', err);
        this.loadingRecent = false;
      }
    }); 
  }

  // Load chart data (now called after view is ready)
  loadChartData() {
  // Bar chart: booking status counts
  this.adminService.getRevenueByCategory().subscribe({
    next: (data: any[]) => {

      console.log('Status data for', this.filterRange, data);//debug rad

      const labels = data.map(item => item.category);
      const values = data.map(item => item.total); // Typkonvertering
      this.createPieChart(labels, values);
      this.createBarChart(labels, values);
    },
    error: (err) => console.error('Error loading revenue by category:', err)
  });

  // Pie chart: revenue by category
  this.adminService.getRevenueByCategory().subscribe({
    next: (data: any[]) => {
      const labels = data.map(item => item.category);
      const values = data.map(item => item.total);
      this.createPieChart(labels, values);
    },
    error: (err) => console.error('Error loading revenue by category:', err)
  });
  }

  onRangeChange() {
    console.log('Range changed to:', this.filterRange); //debug rad

    this.loadRecentBookings();

  // Reload chart data with new range (if your chart endpoint uses range)
    this.loadChartData(); // Ladda om diagrammen med nya filter
  }

//Skapa barchart- jag avvaktar med denna chart. Jag är inte nöjd med nuvarande inställn
createBarChart(labels: string[], data: number[]) {
  if (this.barChart) this.barChart.destroy();
  const ctx = this.barChartCanvas?.nativeElement?.getContext('2d');
  if (!ctx) return;

  // Färger baserat på status
  const backgroundColors = labels.map(label => {
    switch (label) {
      case 'confirmed': return 'rgba(75, 192, 75, 0.6)';   // grön
      case 'cancelled': return 'rgba(255, 99, 132, 0.6)'; // röd
      default: return 'rgba(12, 170, 131, 0.6)';         // blå (pending etc)
    }
  });
  const borderColors = labels.map(label => {
    switch (label) {
      case 'confirmed': return 'rgba(75, 192, 75, 1)';
      case 'cancelled': return 'rgb(133, 3, 31)';
      default: return 'rgb(9, 7, 156)';
    }
  });

  this.barChart = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: labels,
      datasets: [{
        label: 'Number of Bookings',
        data: data,
        backgroundColor: backgroundColors,
        borderColor: borderColors,
        borderWidth: 1
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: true,
      plugins: {
        legend: { position: 'top' },
        tooltip: {
          callbacks: {
            label: (context) => {
              const value = context.raw as number;
              const status = context.label; // t.ex. "confirmed" eller "cancelled"
              const statusText = status.charAt(0).toUpperCase() + status.slice(1);
              return `${statusText}: ${value} booking${value !== 1 ? 's' : ''}`;
            }
          }
        }
      }
    }
  });
}

//Skapa PieChart
createPieChart(labels: string[], data: number[]) {
  
  if (this.pieChart) this.pieChart.destroy();

  const ctx = this.pieChartCanvas?.nativeElement?.getContext('2d');
  if (!ctx) {
     console.warn('Pie chart canvas not ready yet');
     return;
  }
  this.pieChart = new Chart(ctx, {
    type: 'pie',
    data: {
      labels: labels,
      datasets: [{
        data: data,
        backgroundColor: ['#c00625', '#1203a0', '#fad506', '#32a704', '#f107bf', '#08a6ac'],
        hoverOffset: 4
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: true,
      plugins: {
        tooltip: { callbacks: { label: (ctx) => `${ctx.label}: ${ctx.raw} SEK` } }
      }
    }
  });
}

  //SEARCH BAR= Computed filtered bookings based on searchTerm
  get filteredBookings(): any[] {
    if (!this.searchTerm.trim()) {
      return this.recentBookings;
    }
    const term = this.searchTerm.toLowerCase();
    return this.recentBookings.filter(booking =>
      booking.id?.toLowerCase().includes(term) ||
      booking.customer_name?.toLowerCase().includes(term) ||
      booking.email?.toLowerCase().includes(term) ||
      booking.resource_name?.toLowerCase().includes(term) ||
      booking.type?.toLowerCase().includes(term) ||
      booking.status?.toLowerCase().includes(term)
    );
  }

  //----------metoder för Editable table-----------------------------------------------------
  loadEditableBookings() {
    this.adminService.getAllBookings().subscribe({
    next: (data) => {
      this.editableBookings = data;
    },
      error: (err) => console.error('Error loading all bookings:', err)
    });
  }

  //Toggle selection of a booking=Editable table
  toggleBookingSelection(booking: any) {
  if (this.selectedBookingIds.has(booking.id)) {
    this.selectedBookingIds.delete(booking.id);
    } else {
      this.selectedBookingIds.add(booking.id);
    }
  }

  // Check if a booking is selected =Editable table
  isBookingSelected(booking: any): boolean {
    return this.selectedBookingIds.has(booking.id);
  }

  // Select all bookings==Editable table
  toggleSelectAll(event: any) {
    if (event.target.checked) {
      this.editableBookings.forEach(b => this.selectedBookingIds.add(b.id));
    } else {
      this.selectedBookingIds.clear();
    }
  }

  // Edit the selected booking (must be exactly ONE!!)
  editBooking() {
    if (this.selectedBookingIds.size !== 1) {
      this.notifService.warning('Please select exactly one booking to edit.', 3000);
      return;
    
    }
    const selectedId = Array.from(this.selectedBookingIds)[0];
    const selected = this.editableBookings.find(b => b.id === selectedId);
    if (selected) {
       console.log('📦 Selected booking for edit:', selected); //debug rad
      console.log('start_date:', selected.start_date, 'end_date:', selected.end_date);

      this.editingBooking = { ...selected }; // clone
    }
  }

  // Save the edited booking= Editable table
  saveBooking() {
  if (!this.editingBooking) return;

  console.log('💾 Saving booking:', this.editingBooking);

  // Client-side date validation
  const start = new Date(this.editingBooking.start_date);
  const end = new Date(this.editingBooking.end_date);
  if (end <= start) {
    this.notifService.warning('End date must be after start date', 3000);
    return;
  }

  this.adminService.updateBooking(this.editingBooking.id, {
    start_date: this.editingBooking.start_date,   // use underscore
    end_date: this.editingBooking.end_date        // use underscore
    }).subscribe({
      next: () => {
        this.loadEditableBookings();
        this.editingBooking = null;
        this.selectedBookingIds.clear();
        this.notifService.success('Booking updated successfully', 3000);
      },
      error: (err) => {
        console.error('Error updating booking:', err);
        const message = err.error?.message || 'Update failed. Please try again.';
        this.notifService.error(message, 5000);
      }
    });
  }

  // Delete selected bookings= editable tabell
  deleteSelectedBookings() {
    if (this.selectedBookingIds.size === 0) {
      this.notifService.warning('No bookings selected.', 3000);
      return;
    }
    this.pendingDeleteCount = this.selectedBookingIds.size;
    this.showDeleteConfirm.set(true);
  }

  //Att göra - radera metod behövs 
  performDelete() {
  this.showDeleteConfirm.set(false);
  const deletions = Array.from(this.selectedBookingIds).map(id =>
    this.adminService.deleteBooking(id).toPromise()
  );

    Promise.all(deletions)
      .then((results) => {
        const successful = results.filter(r => r?.success).length;
        const failed = this.pendingDeleteCount - successful;
        if (failed === 0) {
          this.notifService.success(`Successfully deleted ${successful} booking(s).`, 3000);
        } else {
          this.notifService.warning(`Deleted ${successful} of ${this.pendingDeleteCount} booking(s). ${failed} failed.`, 5000);
        }
        this.loadEditableBookings(); // refresh table
        this.selectedBookingIds.clear();
        if (this.editingBooking && this.selectedBookingIds.has(this.editingBooking.id)) {
          this.editingBooking = null;
        }
      })
      .catch(err => {
        console.error('Delete failed', err);
        this.notifService.error('Delete failed. Please try again.', 5000);
      })
      .finally(() => {
        this.pendingDeleteCount = 0;
      });
  }

   // 🔵 NEW: CREATE BOOKING MODAL METHODS....................................................

   // 🔵 NEW: Load all users from backend for the customer dropdown
  loadUsers() {
    this.http.get<any[]>(`${environment.apiUrl}/users`).subscribe({
      next: (response: any) => {
        this.availableUsers = response.data || response; // fallback to response if it's already array
         console.log('Loaded users:', this.availableUsers); // debug
      },
        error: (err) => console.error('Error loading users:', err)
      });
  }

   // 🔵 NEW: Load equipment or studios depending on selected booking type
  loadResources() {
    const endpoint = this.newBooking.booking_type === 'equipment' ? 'equipment' : 'studios';
    this.http.get<any[]>(`${environment.apiUrl}/${endpoint}`).subscribe({
      next: (data) => {
        // Map each resource to have an 'id' property
        const mapped = data.map(resource => ({
          ...resource,
          id: resource.equip_id || resource.studio_id || resource.id
        }));
        this.availableResources = mapped;
        console.log('Mapped resources:', mapped);
      },
      error: (err) => console.error('Error loading resources:', err)
    });
  }

  // 🔵 NEW: Open the create booking modal and reset the form
  openCreateModal() {
    this.newBooking = {
      booking_type: 'equipment',
      user_id: '',
      manual_name: '',
      manual_email: '',
      resource_id: '',
      start_date: '',
      end_date: '',
      quantity: 1,
      
    };
    this.useManualCustomer = false;
    this.loadResources(); // load equipment by default
    this.showCreateModal.set(true);
    this.newBooking.user_id = '';
  }

  // 🔵 NEW: Close the create booking modal
  closeCreateModal() {
    this.showCreateModal.set(false);
  }
 
  // 🔵 NEW: When booking type changes, reload the resource list
  onBookingTypeChange() {
    this.newBooking.resource_id = '';
    this.loadResources();
  }

  // 🔵 NEW: Submit the new booking to the backend
  submitCreateBooking() {
    // Basic validation
    if (!this.newBooking.resource_id) {
      this.notifService.warning('Please select a resource.', 3000);
      return;
    }
    if (!this.newBooking.start_date || !this.newBooking.end_date) {
      this.notifService.warning('Please fill in start and end dates.', 3000);
      return;
    }
    if (new Date(this.newBooking.end_date) <= new Date(this.newBooking.start_date)) {
      this.notifService.warning('End date must be after start date.', 3000);
      return;
    }
    if (!this.useManualCustomer && !this.newBooking.user_id) {
      this.notifService.warning('Please select a customer.', 3000);
      return;
    }
    if (this.useManualCustomer && (!this.newBooking.manual_name || !this.newBooking.manual_email)) {
      this.notifService.warning('Please enter customer name and email.', 3000);
      return;
    }
 
    this.createLoading = true;
    
    console.log('New booking state:', this.newBooking);//debug rad
    console.log('Resource ID:', this.newBooking.resource_id);//debug rad
    console.log('Available resources:', this.availableResources);//debug rad

    const endpoint = this.newBooking.booking_type === 'equipment'
      ? `${environment.apiUrl}/equipment/${this.newBooking.resource_id}/bookings`
      : `${environment.apiUrl}/studios/${this.newBooking.resource_id}/bookings`;

      
      const payload: any = {
        
        start_time: this.newBooking.start_date,   // renamed
        end_time: this.newBooking.end_date,
        quantity: this.newBooking.booking_type === 'equipment' ? this.newBooking.quantity : undefined
      };

    // 🔵 NEW: attach either selected user_id or manual customer info
    if (this.useManualCustomer) {
      payload.manual_name = this.newBooking.manual_name;
      payload.manual_email = this.newBooking.manual_email;
    } else {
      payload.user_id = this.newBooking.user_id;
    }

    if (!this.useManualCustomer) {
      payload.user_id = this.newBooking.user_id;
    }
    console.log('Sending payload:', payload);
    
    this.http.post(endpoint, payload).subscribe({
      next: () => {
        this.notifService.success('Booking created successfully!', 3000);
        this.closeCreateModal();
        this.loadEditableBookings(); // 🔵 NEW: refresh table so new booking appears
        this.loadRecentBookings();
        this.createLoading = false;
      },
      error: (err) => {
        console.error('Error creating booking:', err);
        const message = err.error?.message || 'Failed to create booking.';
        this.notifService.error(message, 5000);
        this.createLoading = false;
      }
    });
  }


}
