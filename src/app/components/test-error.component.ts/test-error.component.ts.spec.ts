import { ComponentFixture, TestBed } from '@angular/core/testing';

import { TestErrorComponentTs } from './test-error.component.ts';

describe('TestErrorComponentTs', () => {
  let component: TestErrorComponentTs;
  let fixture: ComponentFixture<TestErrorComponentTs>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TestErrorComponentTs]
    })
    .compileComponents();

    fixture = TestBed.createComponent(TestErrorComponentTs);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
