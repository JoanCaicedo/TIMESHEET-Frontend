import { ComponentFixture, TestBed } from '@angular/core/testing';

import { Aprobacion } from './aprobacion';

describe('Aprobacion', () => {
  let component: Aprobacion;
  let fixture: ComponentFixture<Aprobacion>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Aprobacion]
    })
    .compileComponents();

    fixture = TestBed.createComponent(Aprobacion);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
