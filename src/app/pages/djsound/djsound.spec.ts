import { ComponentFixture, TestBed } from '@angular/core/testing';

import { Djsound } from './djsound';

describe('Djsound', () => {
  let component: Djsound;
  let fixture: ComponentFixture<Djsound>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Djsound]
    })
    .compileComponents();

    fixture = TestBed.createComponent(Djsound);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
