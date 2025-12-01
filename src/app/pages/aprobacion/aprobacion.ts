import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { NgFor, NgIf, DatePipe, DecimalPipe, CurrencyPipe } from '@angular/common';
import { Auth } from '../../services/auth';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Traducciones, Traduccion } from '../../services/traducciones';
import { enviroment } from '../../../enviroment/enviroment';
import { CommonModule } from '@angular/common';
import { IdiomaService } from '../../services/IdiomaService';

declare var bootstrap: any;

@Component({
  selector: 'app-aprobacion',
  standalone: true,
  imports: [
    FormsModule,
    NgFor,
    NgIf,
    DatePipe,
    CommonModule
],
  templateUrl: './aprobacion.html',
  styleUrls: ['./aprobacion.css']
})
export class Aprobacion implements OnInit {

  constructor(
    private router: Router,
    public auth: Auth,
    private http: HttpClient,
    private idiomaService: IdiomaService
  ) { }

  oficinaNombre = '';
  empleadoNombre = '';
  puestoNombre = '';
  areaNombre = '';
  periodoActual = '-';

  registrosAprobacion: any[] = [];
  detalleRegistro: any[] = [];
  comentario = '';
  registroSeleccionado: any = null;
  accion: 'aprobar' | 'rechazar' = 'aprobar';
  ultimaConexion: string | null = null;

  modalDetalle: any;
  modalComentario: any;

  textos: { [key: string]: string } = {};
  idiomaActual = 'LG000001';

  mapIdiomasDisplay: { [key: string]: { codigo: string; bandera: string } } = {
    'LG000001': { codigo: 'ES', bandera: 'cr' },
    'LG000002': { codigo: 'EN', bandera: 'us' },
    'LG000003': { codigo: 'PT', bandera: 'br' }
  };

  ngOnInit(): void {
    const usuario = this.auth.obtenerUsuario();
    if (!usuario) { this.router.navigate(['/login']); return; }

    this.idiomaService.textos$.subscribe(textos => {
      this.textos = textos;
    });

    this.empleadoNombre = `${usuario.atr_nombre} ${usuario.atr_apellido}`;
    this.oficinaNombre = usuario.oficina_descripcion ?? 'No asignada';
    this.puestoNombre = usuario.puesto_descripcion ?? 'No asignado';
    this.areaNombre = usuario.area_descripcion ?? 'No asignada';
    this.ultimaConexion = this.auth.obtenerUltimaConexion();

    this.obtenerPeriodoActual();
  }

  obtenerPeriodoActual() {
    this.http.post<any>(enviroment.apiBase + '/periodo/actual', {}).subscribe({
      next: p => {this.periodoActual = p.atr_descripcion || 'No disponible';
        this.cargarResumen();
      },
      error: () => this.periodoActual = 'No disponible'
    });
  }

  cargarResumen() {
    const usuario = this.auth.obtenerUsuario()?.atr_usuario;
    if (!usuario) return;

    const payload = { usuarioAprobador: usuario, periodo: this.periodoActual };

    this.http.post<any[]>(enviroment.apiBase + '/aprobaciones/resumen', payload).subscribe({
      next: resumenData => {
        this.registrosAprobacion = resumenData.map(d => ({
          proyecto: d.proyecto,
          usuario: d.usuario,
          totalHoras: d.totalHoras,
          totalGastos: d.totalGastos,
          nivel: d.nivel,
          comentario: d.ultimoComentario
        }));
      },
      error: err => console.error('Error cargando resumen', err)
    });
  }

  cargarDetalle(registro: any): Promise<void> {
    if (!registro || !registro.usuario || !registro.proyecto) {
      console.error('Registro inválido para detalle', registro);
      return Promise.resolve();  // <-- devuelve Promise vacío
    }

    this.registroSeleccionado = registro;
    this.detalleRegistro = [];

    const payload = {
      usuario: registro.usuario,
      proyecto: registro.proyecto
    };

    return this.http.post<any>(enviroment.apiBase + '/aprobaciones/detalle', payload).toPromise()
      .then(data => {
        if (!data || !data.rows) {
          console.error('Respuesta inválida del backend', data);
          return;
        }

        this.detalleRegistro = data.rows.map((d: any) => ({
          fecha: d.Fecha,
          consecutivo: d.consecutivo,
          idTimesheet: d.idTimesheet,
          oficina: d.Pais,
          cliente: d.Tipo === 'F' ? d.Cliente : 'No aplica',
          proyecto: d.Proyecto,
          area: d.LineaNegocio,
          tipo: d.Tipo === 'F' ? 'Facturable' : 'No Facturable',
          horas: d.Horas,
          gastos: d.Gastos,
          descripcion: d.Descripcion
        }));

        this.registroSeleccionado = this.detalleRegistro[0];

        console.log('Detalle cargado:', this.detalleRegistro);
      })
      .catch(err => {
        console.error('Error cargando detalle', err);
        alert('Ocurrió un error al cargar el detalle del registro.');
      });
  }

  abrirDetalle(registro: any) {
    this.cargarDetalle(registro).then(() => {
      const modalEl = document.getElementById('modalDetalle');
      if (modalEl) {
        if (!this.modalDetalle) {
          this.modalDetalle = new bootstrap.Modal(modalEl);
        }
        this.modalDetalle.show();
      } else {
        console.error('Modal detalle no encontrado en el DOM');
      }
    });
  }

  abrirModalComentario(registro: any, accion: 'aprobar' | 'rechazar') {
    this.comentario = '';
    this.accion = accion;

    const cargar = !registro.fecha || !registro.idTimesheet || !registro.consecutivo;

    const cargarPromesa = cargar ? this.cargarDetalle(registro) : Promise.resolve();

    cargarPromesa.then(() => {
      // Ahora registroSeleccionado ya tiene los datos del detalle
      if (!cargar) this.registroSeleccionado = registro; // si ya tiene todo, asignar directamente

      const modalEl = document.getElementById('modalComentario');
      if (modalEl) {
        if (!this.modalComentario) this.modalComentario = new bootstrap.Modal(modalEl);
        this.modalComentario.show();
      } else {
        console.error('Modal comentario no encontrado en el DOM');
      }
    });
  }

  confirmarDecision() {
    if (!this.comentario.trim()) {
      alert('Debe ingresar un comentario.');
      return;
    }

    if (!this.registroSeleccionado) {
      alert('No hay proyecto seleccionado.');
      return;
    }

    // Filtrar todos los registros del proyecto seleccionado
    const registrosProyecto = this.detalleRegistro.filter(r =>
      r.Proyecto === this.registroSeleccionado.Proyecto
    );

    if (registrosProyecto.length === 0) {
      alert('No hay registros para aprobar/rechazar.');
      return;
    }

    // Mostrar los registros en consola para verificar
    console.log('Registros del proyecto seleccionado:');
    registrosProyecto.forEach(r => {
      console.log(`idTimesheet: ${r.idTimesheet}, Fecha: ${r.Fecha}, Consecutivo: ${r.consecutivo}, Horas: ${r.Horas}, Gastos: ${r.Gastos}`);
    });

    // Iterar sobre cada registro y enviar payload individual al backend
    registrosProyecto.forEach(registro => {
      const payload = {
        idTimesheet: registro.idTimesheet,
        fechaReporte: new Date(registro.fecha).toISOString().substring(0, 10),
        consecutivo: registro.consecutivo,
        usuarioAprueba: this.auth.obtenerUsuario().atr_usuario,
        comentario: this.comentario
      };

      const url = this.accion === 'aprobar'
        ? `${enviroment.apiBase}/aprobaciones/aprobar`
        : `${enviroment.apiBase}/aprobaciones/rechazar`;

      this.http.post<any>(url, payload).subscribe({
        next: () => {
          console.log(`Registro ${this.accion} correctamente: idTimesheet ${registro.idTimesheet}, Fecha ${registro.Fecha}`);
          this.modalComentario.hide();
          this.cargarResumen();
        },
        error: (err) => {
          console.error(`Error al procesar registro idTimesheet ${registro.idTimesheet}, Fecha ${registro.Fecha}:`, err);
        }
      });
    });
  }

  cerrarSesion() {
    const modalElement = document.getElementById('modalCerrarSesion');
    const modalInstance = bootstrap.Modal.getInstance(modalElement);
    if (modalInstance) modalInstance.hide();
    const backdrop = document.querySelector('.modal-backdrop');
    if (backdrop) backdrop.remove();
    const token = this.auth.obtenerToken();
    if (token) {
      this.http.post(enviroment.apiBase + '/usuario/logout', {}, {
        headers: new HttpHeaders({ Authorization: `Bearer ${token}` })
      }).subscribe({
        next: () => console.log("Logout registrado en backend"),
        error: (err) => console.error("Error registrando logout", err),
        complete: () => {
          this.auth.logout();
           this.router.navigate(['/login']);
        }
      });
    } else {
      // Si no hay token igual cerramos
      this.auth.logout();
       this.router.navigate(['/login']);
    }
  }
}
