import { ComponentFixture, TestBed } from '@angular/core/testing';

import { Lenses } from './lenses';

describe('Lenses', () => {
  let component: Lenses;
  let fixture: ComponentFixture<Lenses>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Lenses]
    })
    .compileComponents();

    fixture = TestBed.createComponent(Lenses);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
