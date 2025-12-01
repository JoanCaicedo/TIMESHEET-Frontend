import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { NgFor, NgIf, DatePipe } from '@angular/common';
import { Auth } from '../../services/auth';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatInputModule } from '@angular/material/input';
import { MatNativeDateModule } from '@angular/material/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { NgbDatepickerModule } from '@ng-bootstrap/ng-bootstrap';
import { NgbDateStruct } from '@ng-bootstrap/ng-bootstrap';
import { NgbDatepickerConfig } from '@ng-bootstrap/ng-bootstrap';
import { Traducciones, Traduccion } from '../../services/traducciones';
import { enviroment } from '../../../enviroment/enviroment';
import { IdiomaService } from '../../services/IdiomaService';
 
declare var bootstrap: any;

export interface ComentarioUI {
  usuario: string;
  mensaje: string;
  proyecto?: string;
}

@Component({
  selector: 'app-timesheet',
  standalone: true,
  imports: [FormsModule, CommonModule, NgFor, NgIf, DatePipe, MatFormFieldModule, MatDatepickerModule, MatInputModule, MatNativeDateModule, NgbDatepickerModule],
  templateUrl: './wd_timesheet.html',
  styleUrls: ['./timesheet.css']
})
export class Timesheet implements OnInit {
  constructor(
    private router: Router, 
    public auth: Auth, 
    private http: HttpClient, 
    private datepickerConfig: NgbDatepickerConfig,
    private idiomaService: IdiomaService
   ) { }

  // Datos generales
  oficinaNombre: string = '';
  empleadoNombre: string = '';
  puestoNombre: string = '';
  periodo: string = '';
  periodoActual: string = '-';
  dia: string = '';
  fechaDesde!: NgbDateStruct;
  fechaHasta!: NgbDateStruct;
  modeloFecha: NgbDateStruct | null = null;
  mensajeExito: string = '';
  errorMensaje: string = '';
  mensajeProyectoError: string = '';
  mensajeClienteError: string = '';

  // Oficinas
  listaOficinas: { fd_id_oficina: string; fd_descripcion: string }[] = [];
  oficinaSeleccionadaId: string = '';
  oficinaOriginalId: string = '';

  // Cliente
  clienteId: string | null = null;
  clienteNombre: string = '';
  clienteSeleccionadoId: string = '';
  filtroCliente: string = '';
  listaClientes: { atr_IdCliente: string; atr_Descripcion: string }[] = [];

  // Proyecto
  proyectoId: string = '';
  proyectoNombre: string = '';
  proyectoSeleccionadoId: string = '';
  filtroProyecto: string = '';
  listaProyectos: { id_proyecto: string; nombre_proyecto: string; fb_id_area?: string; nombre_area?: string; fd_flag_fecha_rango?: string; }[] = [];

  // Área
  areaId: string = '';
  areaNombre: string = '';
  areaNombreFormulario: string = '';
  areaIdFormulario: string = '';

  // Otros campos
  facturable: string = 'F';
  horas: number | null = null;
  gastos: string = '';      // <-- ¡importante! string, no number
  descripcion: string = '';
  horasValidas: boolean = false;
  gastosValidos = false;
  descValida: boolean = false;
  registroSeleccionado: any = null;
  enviandoAprobacion = false;
  mostrarModalConfirmacion = false;
  bloquearSeleccion = false;
  comentarios: ComentarioUI[] = [];
  comentariosNoFacturables: ComentarioUI[] = [];
  ocultarBotonEnvio: boolean = false;
  ultimaConexion: string | null = null;
  mostrarTicket: boolean = false;
  ticket: string = '';

  // Totales
  totalFacturable: number = 0;
  totalNoFacturable: number = 0;
  totalHoras: number = 0;
  totalGastos: number = 0;

  // Listas para tablas
  registrosFacturables: any[] = [];
  registrosNoFacturables: any[] = [];

  // Fechas
  fechaDesdeRango?: NgbDateStruct;
  fechaHastaRango?: NgbDateStruct;
  flagFechaRango: boolean = false;   // Flag que activa rango
  fechaReporteUsuario?: NgbDateStruct;
  minDateUI?: NgbDateStruct;

  // Modales bootstrap instances
  modalCliente: any;
  modalRegistro: any;
  modalModificar: any;
  modalEliminar: any;
  modalEnvioAprobacion: any;
  modalProyecto: any;

  // Traducciones dinámicas
  textos: { [key: string]: string } = {};
  idiomaActual: string = 'LG000001';

  // Para mostrar código de idioma y bandera
  mapIdiomasDisplay: { [key: string]: { codigo: string; bandera: string } } = {
    'LG000001': { codigo: 'ES', bandera: 'cr' },
    'LG000002': { codigo: 'EN', bandera: 'us' },
    'LG000003': { codigo: 'PT', bandera: 'br' }
  };


  ngOnInit(): void {
    this.errorMensaje = '';
    const usuario = this.auth.obtenerUsuario();

    if (!usuario) {
      this.router.navigate(['/login']);
      return;
    }

    this.idiomaService.textos$.subscribe(textos => {
      this.textos = textos;
    });

    this.empleadoNombre = `${usuario.atr_nombre} ${usuario.atr_apellido}`;
    this.oficinaNombre = usuario.oficina_descripcion ?? 'No asignada';
    this.puestoNombre = usuario.puesto_descripcion ?? 'No asignado';
    this.areaNombre = usuario.area_descripcion ?? 'No asignada';
    this.oficinaOriginalId = usuario.atr_id_Oficina ?? '';
    this.modeloFecha = null;
    this.ultimaConexion = this.auth.obtenerUltimaConexion();

    this.cargarOficinas(this.oficinaOriginalId);
    this.obtenerPeriodoActual();
    this.cargarRegistrosFacturables(usuario.atr_usuario);
    this.cargarRegistrosNoFacturables(usuario.atr_usuario);
    this.cargarComentariosFacturables(usuario.atr_usuario);
    this.cargarComentariosNoFacturables(usuario.atr_usuario);
    this.cargarFechaReporteUsuario();
  }

  cargarOficinas(oficinaUsuarioId: string) {
    this.http.post<{ fd_id_oficina: string; fd_descripcion: string }[]>(
      enviroment.apiBase + '/oficinas', {}
    ).subscribe({
      next: (data) => {
        this.listaOficinas = data.filter(oficina =>
        oficina.fd_id_oficina !== 'OF000006' && oficina.fd_id_oficina !== 'OF000007' && oficina.fd_id_oficina !== 'OF000009');
        const oficina = this.listaOficinas.find(o => o.fd_id_oficina === oficinaUsuarioId);
        if (oficina) {
          this.oficinaSeleccionadaId = oficina.fd_id_oficina;
        } else if (this.listaOficinas.length > 0) {
          this.oficinaSeleccionadaId = this.listaOficinas[0].fd_id_oficina;
        }
      },
      error: (err) => {
        console.error('Error cargando oficinas:', err);
      }
    });
  }

  onOficinaChange() {
    this.clienteId = null;
    this.clienteNombre = '';
    this.clienteSeleccionadoId = '';
    this.listaClientes = [];
    this.filtroCliente = '';

    this.buscarClientes();

    this.proyectoId = '';
    this.proyectoNombre = '';
    this.filtroProyecto = '';
    this.listaProyectos = [];
    this.areaId = '';
    this.areaNombreFormulario = '';
    this.mostrarTicket = false;
    this.ticket = '';
  }

  get oficinaSeleccionadaDescripcion(): string {
    const oficina = this.listaOficinas.find(o => o.fd_id_oficina === this.oficinaSeleccionadaId);
    return oficina ? oficina.fd_descripcion : '';
  }

  obtenerPeriodoActual() {
    this.http.post<any>(enviroment.apiBase + '/periodo/actual', {}).subscribe({
      next: (periodoObj) => {
        this.periodoActual = periodoObj.atr_descripcion || 'No disponible';
        this.periodo = periodoObj.atr_id_periodo || '';

        this.fechaDesde = this.convertirAFechaStruct(periodoObj.atr_desde);
        this.fechaHasta = this.convertirAFechaStruct(periodoObj.atr_hasta);
        this.modeloFecha = null;
        //this.modeloFecha = this.obtenerFechaHoy();

        // Limitar calendario al mes del período
        this.datepickerConfig.minDate = this.fechaDesde;
        this.datepickerConfig.maxDate = this.fechaHasta;
      },
      error: () => {
        this.periodoActual = 'No disponible';
        this.periodo = '';
      }
    });
  }

  onDateSelect(date: NgbDateStruct) {
    this.modeloFecha = date;
    this.dia = this.convertirADiaString(date);
    this.validarFechaManual();
  }

  validarFechaManual() {
    if (!this.modeloFecha) return;

    const fecha = new Date(this.modeloFecha.year, this.modeloFecha.month - 1, this.modeloFecha.day);
    const desde = new Date(this.fechaDesde.year, this.fechaDesde.month - 1, this.fechaDesde.day);
    const hasta = new Date(this.fechaHasta.year, this.fechaHasta.month - 1, this.fechaHasta.day);
    const hoy = new Date();

    if (fecha < desde || fecha > hasta || fecha > hoy) {
      this.errorMensaje = "La fecha seleccionada no está permitida.";
      setTimeout(() => {
        this.errorMensaje = '';
        this.modeloFecha = null;
      }, 2000);

    } else {
      this.dia = this.convertirADiaString(this.modeloFecha);
    }
  }

  private convertirAFechaStruct(fechaStr: string): NgbDateStruct {
    const [year, month, day] = fechaStr.split('-').map(Number);
    return { year, month, day };
  }

  private convertirADiaString(fecha: NgbDateStruct): string {
    const dia = fecha.day.toString().padStart(2, '0');
    const mes = fecha.month.toString().padStart(2, '0');
    return `${fecha.year}-${mes}-${dia}`;
  }

  obtenerFechaHoy(): NgbDateStruct {
    const hoy = new Date();
    return {
      year: hoy.getFullYear(),
      month: hoy.getMonth() + 1, // Los meses en JS van de 0 a 11
      day: hoy.getDate()
    };
  }

  deshabilitarFinesSemana = (date: NgbDateStruct): boolean => {
    const jsDate = new Date(date.year, date.month - 1, date.day);
    const diaSemana = jsDate.getDay(); // 0 = Domingo, 6 = Sábado
    return diaSemana === 0 || diaSemana === 6;
  };

  private maxDate(a: NgbDateStruct, b?: NgbDateStruct): NgbDateStruct {
    if (!b) return a;
    const da = new Date(a.year, a.month - 1, a.day);
    const db = new Date(b.year, b.month - 1, b.day);
    const m = (da >= db) ? da : db;
    return { year: m.getFullYear(), month: m.getMonth() + 1, day: m.getDate() };
  }

  cargarFechaReporteUsuario() {
    const usuario = this.auth.obtenerUsuario();
    const token = this.auth.obtenerToken();
    if (!usuario?.atr_usuario) return;

    const body = { accion: 'SELECT', username: usuario.atr_usuario };

    this.http.post<any>(enviroment.apiBase + '/usuario/crud', body, {
      headers: new HttpHeaders({ Authorization: `Bearer ${token}` })
    }).subscribe(res => {
      if (res?.fecha_reporte) {
        const [y, m, d] = res.fecha_reporte.split('-').map((n: string) => +n);
        this.fechaReporteUsuario = { year: y, month: m, day: d };
      } else {
        this.fechaReporteUsuario = undefined;
      }
      this.minDateUI = this.maxDate(this.fechaDesde, this.fechaReporteUsuario);
    });
  }


  cargarRegistrosFacturables(usuarioId: string) {
    this.http.post<any[]>(enviroment.apiBase + '/timesheet/detalle', { tipo: 'F', usuario: usuarioId })
      .subscribe({
        next: (data) => {
          this.registrosFacturables = data.map(item => ({
            id_timesheet: item.atr_id_timesheet,
            fecha: new Date(item.atr_fecha),
            consecutivo: item.atr_consecutivo,
            oficina: item.atr_pais,
            cliente: item.atr_cliente,
            proyecto: item.atr_proyecto,
            area: item.atr_area,
            horas: item.atr_horas,
            gastos: item.atr_gastos,
            descripcion: item.atr_descripcion,
            status: item.atr_status
          }));
          this.calcularTotales();
          this.evaluarBloqueo();
        },
        error: (err) => {
          console.error('Error cargando facturables:', err);
          this.registrosFacturables = [];
        }
      });
  }

  cargarRegistrosNoFacturables(usuarioId: string) {
    this.http.post<any[]>(enviroment.apiBase + '/timesheet/detalle', { tipo: 'N', usuario: usuarioId })
      .subscribe({
        next: (data) => {
          this.registrosNoFacturables = data.map(item => ({
            id_timesheet: item.atr_id_timesheet,
            fecha: new Date(item.atr_fecha),
            consecutivo: item.atr_consecutivo,
            oficina: item.atr_pais,
            cliente: item.atr_cliente,
            proyecto: item.atr_proyecto,
            area: item.atr_area,
            horas: item.atr_horas,
            gastos: item.atr_gastos,
            descripcion: item.atr_descripcion,
            status: item.atr_status
          }));
          this.calcularTotales();
          this.evaluarBloqueo();
        },
        error: (err) => {
          console.error('Error cargando no facturables:', err);
          this.registrosNoFacturables = [];
        }
      });
  }

  calcularTotales() {
    const horasF = this.registrosFacturables.reduce((acc, r) => acc + r.horas, 0);
    const horasN = this.registrosNoFacturables.reduce((acc, r) => acc + r.horas, 0);
    const gastosF = this.registrosFacturables.reduce((acc, r) => acc + r.gastos, 0);
    const gastosN = this.registrosNoFacturables.reduce((acc, r) => acc + r.gastos, 0);

    this.totalFacturable = horasF;
    this.totalNoFacturable = horasN;
    this.totalHoras = horasF + horasN;
    this.totalGastos = gastosF + gastosN;
  }

  abrirModalRegistro() {
    if (!this.auth.tienePermiso('registrar_tiempo')) {
      this.errorMensaje = 'No tienes permiso para registrar tiempo.';
      return;
    }

    this.facturable = 'F';
    this.oficinaSeleccionadaId = this.oficinaOriginalId;
    this.clienteId = null;
    this.clienteNombre = '';
    this.clienteSeleccionadoId = '';
    this.filtroCliente = '';
    this.listaClientes = [];

    this.buscarClientes();

    this.proyectoId = '';
    this.proyectoNombre = '';
    this.proyectoSeleccionadoId = '';
    this.listaProyectos = [];
    this.areaId = '';
    this.areaNombreFormulario = '';
    this.horasValidas = false;
    this.horas = null;
    this.gastos = '';
    this.modeloFecha = null;
    this.descripcion = '';
    this.modeloFecha = null;
    this.fechaDesdeRango = undefined;
    this.fechaHastaRango = undefined;
    this.flagFechaRango = false;
    this.mostrarTicket = false;
    this.ticket = '';

    if (!this.modalRegistro) {
      const modalElement = document.getElementById('formModal');
      if (modalElement) {
        this.modalRegistro = new bootstrap.Modal(modalElement);
      }
    }

    setTimeout(() => {
      this.modalRegistro.show();
    }, 0);
  }

  onFacturableChange() {
    this.oficinaSeleccionadaId = this.oficinaOriginalId;
    this.clienteId = null;
    this.clienteNombre = '';
    this.clienteSeleccionadoId = '';
    this.listaClientes = [];
    this.horas = null;
    this.descripcion = '';
    this.filtroCliente = '';
    this.proyectoId = '';
    this.proyectoNombre = '';
    this.proyectoSeleccionadoId = '';
    this.listaProyectos = [];
    this.filtroProyecto = '';
    this.areaNombreFormulario = '';
    this.areaIdFormulario = '';
    //this.modeloFecha = null;
    this.errorMensaje = '';
    this.flagFechaRango = false;
    this.fechaDesdeRango = undefined;
    this.fechaHastaRango = undefined;
    this.mostrarTicket = false;
    this.ticket = '';

    this.buscarClientes();
  }

  abrirModalCliente() {
    if (!this.dia) {
      this.mensajeClienteError = 'Debe seleccionar el día primero.';
      setTimeout(() => this.mensajeClienteError = '', 2000);
      return;
    }

    this.filtroCliente = '';
    this.clienteSeleccionadoId = '';
    this.buscarClientes();
    if (!this.modalCliente) {
      const modalElement = document.getElementById('modalCliente');
      if (modalElement) {
        this.modalCliente = new bootstrap.Modal(modalElement);
      }
    }
    this.modalCliente.show();
  }

  buscarClientes() {
    const filtro = this.filtroCliente.trim();
    const id_oficina = this.oficinaSeleccionadaId || '';

    this.http.post<{ atr_IdCliente: string; atr_Descripcion: string }[]>(enviroment.apiBase + '/clientes/buscar', {
      id_oficina: id_oficina,
      filtro: filtro
    }).subscribe({
      next: (data) => {
        if (data.length === 0) {
          this.listaClientes = [];
          this.clienteSeleccionadoId = '';
        } else {
          this.listaClientes = data;
        }
      },
      error: (err) => {
        this.mensajeClienteError = 'Error al cargar clientes:', err;
        this.listaClientes = [];
        this.clienteSeleccionadoId = '';
      }
    });
  }

  seleccionarCliente() {
    if (this.clienteSeleccionadoId === undefined || this.clienteSeleccionadoId === null) {
      this.mensajeClienteError = 'Por favor seleccione un cliente.';
      return;
    }

    const cliente = this.listaClientes.find(c => c.atr_IdCliente === this.clienteSeleccionadoId);
    if (cliente) {
      this.clienteNombre = cliente.atr_Descripcion;
      this.clienteId = cliente.atr_IdCliente === '' ? null : cliente.atr_IdCliente;

      this.onClienteChange();

      this.modalCliente.hide();
    } else {
      this.mensajeClienteError = 'Por favor seleccione un cliente válido.';
    }
  }

  onClienteChange() {
    this.proyectoId = '';
    this.proyectoNombre = '';
    this.listaProyectos = [];
    this.filtroProyecto = '';
    this.areaNombreFormulario = '';
    this.areaIdFormulario = '';
    this.fechaDesdeRango = undefined;
    this.fechaHastaRango = undefined;
    //this.modeloFecha = null;
    this.horas = null;
    this.descripcion = '';
    this.flagFechaRango = false;
    this.fechaDesdeRango = undefined;
    this.fechaHastaRango = undefined;
    this.mostrarTicket = false;
    this.ticket = '';
  }

  abrirModalProyecto() {
    if (this.facturable === 'F' && (!this.clienteId || this.clienteId === '')) {
      this.mensajeProyectoError = 'Primero debe seleccionar un cliente.';
      setTimeout(() => this.mensajeProyectoError = '', 2000);
      return;
    }

    this.filtroProyecto = '';
    this.proyectoSeleccionadoId = '';
    this.buscarProyectos();

    if (!this.modalProyecto) {
      const modalElement = document.getElementById('modalProyecto');
      if (modalElement) {
        this.modalProyecto = new bootstrap.Modal(modalElement);
      }
    }

    this.modalProyecto.show();
  }

  buscarProyectos() {
    const filtro = this.filtroProyecto.trim();
    const id_oficina = this.oficinaSeleccionadaId || '';
    const id_cliente = this.clienteId === null ? '' : this.clienteId;

    this.http.post<any[]>(enviroment.apiBase + '/proyectos/buscar', {
      id_cliente: id_cliente,
      filtro: filtro,
      id_oficina: id_oficina
    }).subscribe({
      next: (data) => {
        this.listaProyectos = data.map(p => ({
          id_proyecto: p.fd_id_proyecto,
          nombre_proyecto: p.fd_descripcion,
          fb_id_area: p.fb_id_area,
          nombre_area: p.fd_descripcion_area,
          fd_flag_fecha_rango: p.fd_flag_fecha_rango
        }))
        .sort((a, b) => a.nombre_proyecto.localeCompare(b.nombre_proyecto));
        this.proyectoSeleccionadoId = '';
      },
      error: (err) => {
        this.mensajeProyectoError = 'Error al cargar proyectos:', err;
        this.listaProyectos = [];
        this.proyectoSeleccionadoId = '';
      }
    });
  }

  seleccionarProyecto() {
    if (this.proyectoSeleccionadoId === undefined || this.proyectoSeleccionadoId === null) {
      this.mensajeProyectoError = 'Por favor seleccione un proyecto.';
      setTimeout(() => this.mensajeProyectoError = '', 2000);
      return;
    }

    const proyecto = this.listaProyectos.find(p => p.id_proyecto === this.proyectoSeleccionadoId);
    if (proyecto) {
      this.proyectoNombre = proyecto.nombre_proyecto;
      this.proyectoId = proyecto.id_proyecto === '' ? '' : proyecto.id_proyecto;
      this.areaIdFormulario = proyecto.fb_id_area || '';
      this.areaNombreFormulario = proyecto.nombre_area || '';

      // Revisar flag
      this.flagFechaRango = proyecto.fd_flag_fecha_rango === 'S';
      if (!this.flagFechaRango) {
        // Inicializar modeloFecha al inicio del periodo si no hay rango
        //this.modeloFecha = null;
      } else {
        // Limpiar fechas de rango si existe flag
        this.fechaDesdeRango = undefined;
        this.fechaHastaRango = undefined;
        this.modeloFecha = null;
      }

      this.modalProyecto.hide();
    } else {
      this.mensajeProyectoError = 'Por favor seleccione un proyecto válido.';
      setTimeout(() => this.mensajeProyectoError = '', 2000);
    }

    const proyectosConTicket = ['PR000006']; // <-- reemplaza con los IDs que requieran ticket

    this.mostrarTicket = proyectosConTicket.includes(this.proyectoId);

    // Limpiar ticket si no aplica
    if (!this.mostrarTicket) {
      this.ticket = '';
    }
  }

  fechasValidas(): boolean {
    if (!this.fechaDesdeRango || !this.fechaHastaRango) {
      return true; // Si falta alguna fecha, no mostramos error
    }

    const desde = new Date(this.fechaDesdeRango.year, this.fechaDesdeRango.month - 1, this.fechaDesdeRango.day);
    const hasta = new Date(this.fechaHastaRango.year, this.fechaHastaRango.month - 1, this.fechaHastaRango.day);

    return hasta >= desde;
  }

  // Helpers comunes de edición
  private readonly teclasPermitidasBase = [
    'Backspace', 'Delete', 'Tab', 'Escape', 'Enter',
    'ArrowLeft', 'ArrowRight', 'Home', 'End'
  ];
  private getSel(input: HTMLInputElement) {
    return {
      start: input.selectionStart ?? input.value.length,
      end: input.selectionEnd ?? input.value.length
    };
  }

  // ================== HORAS ==================

  /** Bloquea símbolos/letras/decimales y números fuera de 1..8 en tiempo real */
  prevenirHorasInvalidas(event: KeyboardEvent) {
    const input = event.target as HTMLInputElement;
    const key = event.key;

    if (event.ctrlKey || event.metaKey) return; // atajos
    if (this.teclasPermitidasBase.includes(key)) return;

    // Solo dígitos 0-9
    if (!/^\d$/.test(key)) { event.preventDefault(); return; }

    const { start, end } = this.getSel(input);
    const actual = input.value ?? '';
    const prospecto = actual.slice(0, start) + key + actual.slice(end);

    // Quitar ceros a la izquierda para evaluar
    const limpio = prospecto.replace(/^0+(\d)/, '$1');

    // Rechazar vacío o "0"
    if (limpio === '' || limpio === '0') { event.preventDefault(); return; }

    // Rango 1..8 (entero)
    const n = parseInt(limpio, 10);
    if (isNaN(n) || n < 1 || n > 8) event.preventDefault();
  }

  /** Limpia/normaliza ante input/pegado/autorrelleno */
  onHorasInput() {
    const raw = (this.horas ?? '').toString();

    // Solo dígitos
    let v = raw.replace(/\D+/g, '');
    // Sin ceros a la izquierda
    v = v.replace(/^0+/, '');

    if (v === '') {
      this.horas = null;
      this.horasValidas = false;
      // (si necesitas limpiar descripción cuando no hay horas válidas)
      // this.descripcion = '';
      return;
    }

    let n = parseInt(v, 10);
    if (isNaN(n)) { this.horas = null; this.horasValidas = false; return; }
    if (n < 1) n = 1;
    if (n > 8) n = 8;

    this.horas = n;
    this.horasValidas = true;
  }

  /** Evita pegar contenido inválido en horas */
  onHorasPaste(event: ClipboardEvent) {
    const data = (event.clipboardData?.getData('text') ?? '').trim();
    // Permitir solo dígitos, y que el resultado esté en 1..8
    const limpio = data.replace(/\D+/g, '').replace(/^0+/, '');
    if (limpio === '') { event.preventDefault(); return; }
    const n = parseInt(limpio, 10);
    if (isNaN(n) || n < 1 || n > 8) event.preventDefault();
  }

  // ================== GASTOS ==================

  /** Bloquea teclas inválidas y controla longitudes prospectivas */
  prevenirGastosInvalidos(event: KeyboardEvent) {
    const input = event.target as HTMLInputElement;
    const key = event.key;

    if (event.ctrlKey || event.metaKey) return; // atajos teclado
    if (this.teclasPermitidasBase.includes(key)) return;

    // Permitir un único punto (.)
    if (key === '.') {
      const { start, end } = this.getSel(input);
      const prospecto = input.value.slice(0, start) + '.' + input.value.slice(end);
      // solo un punto
      if (prospecto.indexOf('.') !== prospecto.lastIndexOf('.')) {
        event.preventDefault(); return;
      }
      // validar longitudes (enteros/decimales) aun sin decimales escritos
      const [e = '', d = ''] = prospecto.split('.');
      if (e.length > 14 || d.length > 2) event.preventDefault();
      return;
    }

    // Solo dígitos
    if (!/^\d$/.test(key)) { event.preventDefault(); return; }

    // Validar longitudes prospectivas
    const { start, end } = this.getSel(input);
    const actual = input.value ?? '';
    const prospecto = actual.slice(0, start) + key + actual.slice(end);
    const [enteros = '', decimales = ''] = prospecto.split('.');

    if (enteros.length > 14) { event.preventDefault(); return; }
    if (decimales.length > 2) { event.preventDefault(); }
  }

  /** Normaliza y PRESERVA el punto final si aún no hay decimales */
  onGastosInput(event: Event) {
    const input = event.target as HTMLInputElement;
    let raw = input.value;

    // 1) Dejar solo dígitos y puntos
    let v = raw.replace(/[^\d.]/g, '');

    // 2) Mantener solo el primer punto
    const firstDot = v.indexOf('.');
    if (firstDot !== -1) {
      v = v.slice(0, firstDot + 1) + v.slice(firstDot + 1).replace(/\./g, '');
    }

    // 3) Partir
    let [e = '', d = ''] = v.split('.');

    // 3a) Normalizar ceros a la izquierda
    if (/^0+$/.test(e)) e = '0';
    else e = e.replace(/^0+(\d)/, '$1');

    // 3b) Limitar longitudes
    if (e.length > 14) e = e.slice(0, 14);
    if (d.length > 2) d = d.slice(0, 2);

    // 3c) Si había punto pero sin enteros, usar "0"
    const teniaPunto = firstDot !== -1;
    if (teniaPunto && e === '') e = '0';

    // 4) Reconstruir — si tenía punto y NO hay decimales aún, conservar "e."
    if (teniaPunto && d.length === 0) {
      v = `${e}.`;
    } else {
      v = d.length > 0 ? `${e}.${d}` : e;
    }

    // 5) Asignar a input y al modelo
    if (v !== input.value) {
      const { start } = this.getSel(input);
      input.value = v;
      // intentar dejar el cursor al final
      queueMicrotask(() => input.setSelectionRange(Math.min(start + 1, v.length), Math.min(start + 1, v.length)));
    }
    this.gastos = v;
    this.gastosValidos = /^\d{1,14}(\.\d{1,2})?$/.test(v);
  }

  /** Pegado seguro con las mismas reglas */
  onGastosPaste(event: ClipboardEvent) {
    const input = event.target as HTMLInputElement;
    const data = (event.clipboardData?.getData('text') ?? '').trim();
    const { start, end } = this.getSel(input);
    const prospecto = input.value.slice(0, start) + data + input.value.slice(end);

    // Reusar limpieza de onGastosInput:
    let v = prospecto.replace(/[^\d.]/g, '');
    const firstDot = v.indexOf('.');
    if (firstDot !== -1) v = v.slice(0, firstDot + 1) + v.slice(firstDot + 1).replace(/\./g, '');
    let [e = '', d = ''] = v.split('.');
    if (/^0+$/.test(e)) e = '0'; else e = e.replace(/^0+(\d)/, '$1');
    if (e.length > 14) e = e.slice(0, 14);
    if (d.length > 2) d = d.slice(0, 2);
    const teniaPunto = firstDot !== -1;
    if (teniaPunto && e === '') e = '0';
    v = (teniaPunto && d.length === 0) ? `${e}.` : (d.length > 0 ? `${e}.${d}` : e);

    if (v !== prospecto) {
      event.preventDefault();
      // reemplazar manualmente y disparar normalización
      const before = input.value.slice(0, start);
      const after = input.value.slice(end);
      input.value = before + v + after;
      this.gastos = input.value;
      queueMicrotask(() => this.onGastosInput({ target: input } as unknown as Event));
    }
  }

  // ================== DESCRIPCIÓN ==================

  /** Recorta a 200 y marca inválido si queda solo espacios */
  onDescripcionInput() {
    if (this.descripcion == null) { this.descripcion = ''; this.descValida = false; return; }
    if (this.descripcion.length > 200) this.descripcion = this.descripcion.slice(0, 200);
    const trimmed = this.descripcion.trim();
    this.descValida = trimmed.length > 0 && trimmed.length <= 200;
  }






  /** (Opcional) Úsalo justo antes de enviar al backend */
  getGastosComoNumero(): number | null {
    const s = (this.gastos ?? '').toString();
    return /^\d{1,14}(\.\d{1,2})?$/.test(s) ? Number(s) : null;
  }


  // (Opcional) Úsalo justo antes de enviar al backend para un chequeo final
  validarDescripcionAntesDeEnviar(): { ok: boolean; mensaje?: string } {
    const s = (this.descripcion ?? '').toString().trim();
    if (s.length === 0) {
      return { ok: false, mensaje: 'La descripción de la tarea es obligatoria.' };
    }
    if (s.length > 200) {
      // Por si cambian el límite del DB o llega desde otra fuente
      return { ok: false, mensaje: 'La descripción no puede superar los 200 caracteres.' };
    }
    return { ok: true };
  }


  abrirModalEditar() {
    if (!this.registroSeleccionado) {
      this.errorMensaje = 'Debe seleccionar un registro para modificar.';
      return;
    }

    // Carga datos del registro seleccionado a variables enlazadas en el modal
    this.horas = this.registroSeleccionado.horas;
    this.gastos = this.registroSeleccionado.gastos;
    this.descripcion = this.registroSeleccionado.descripcion;
    this.horasValidas = (this.horas ?? 0) > 0;

    if (!this.modalModificar) {
      const modalElement = document.getElementById('modalModificar');
      if (modalElement) {
        this.modalModificar = new bootstrap.Modal(modalElement);
      }
    }

    this.modalModificar.show();
  }

  abrirModalEliminar() {
    if (!this.modalEliminar) {
      const modalElement = document.getElementById('modalEliminar');
      if (modalElement) this.modalEliminar = new (window as any).bootstrap.Modal(modalElement);
    }
    this.modalEliminar.show();
  }

  // Método para seleccionar registro desde tabla
  seleccionarRegistro(item: any) {
    console.log('Registro seleccionado:', item);
    this.registroSeleccionado = item;
  }


  // Método para modificar datos (llamar API actualización)
  modificarDatos() {
    if (!this.registroSeleccionado) {
      this.errorMensaje = 'No hay registro seleccionado para modificar.';
      return;
    }

    const usuario = this.auth.obtenerUsuario();
    const token = this.auth.obtenerToken();

    if (!usuario || !usuario.atr_usuario) {
      this.errorMensaje = 'Usuario no válido. Inicie sesión de nuevo.';
      this.router.navigate(['/login']);
      return;
    }

    const payload = {
      atr_id_timesheet: this.registroSeleccionado.id_timesheet,
      atr_fecha_reporte: this.registroSeleccionado.fecha.toISOString().substring(0, 10), // formato YYYY-MM-DD
      atr_consecutivo: this.registroSeleccionado.consecutivo,
      atr_horas: this.horas,
      atr_gastos: this.gastos,
      atr_desc_tarea: this.descripcion,
      atr_usuario: usuario.atr_usuario,
    };


    const headers = {
      Authorization: `Bearer ${token}`
    };

    this.http.put(enviroment.apiBase + '/timesheet/actualizar', payload, { headers, responseType: 'text' as const })
      .subscribe({
        next: (res) => {
          this.mensajeExito = res;
          this.cargarRegistrosFacturables(usuario.atr_usuario);
          this.cargarRegistrosNoFacturables(usuario.atr_usuario);

          setTimeout(() => {
            this.mensajeExito = '';
            this.registroSeleccionado = null;
            if (this.modalModificar) this.modalModificar.hide();
          }, 2000);
        },
        error: (err) => {
          console.error('Error al actualizar:', err);
          this.errorMensaje = 'Ocurrió un error al actualizar los datos. Verifica que todos los campos estén correctos.';
          setTimeout(() => {
            this.errorMensaje = '';
          }, 2000);
        }
      });
  }


  guardarDatos() {
    const usuario = this.auth.obtenerUsuario();
    const token = this.auth.obtenerToken();

    if (!usuario || !usuario.atr_usuario) {
      this.errorMensaje = 'Usuario no válido. Inicie sesión de nuevo.';
      this.router.navigate(['/login']);
      return;
    }

    const detalles: any[] = [];
    const gastosParaEnviar = this.gastos && this.gastos.trim() !== '' ? this.gastos : '0';

    if (this.flagFechaRango && this.fechaDesdeRango && this.fechaHastaRango) {
      const desde = new Date(this.fechaDesdeRango.year, this.fechaDesdeRango.month - 1, this.fechaDesdeRango.day);
      const hasta = new Date(this.fechaHastaRango.year, this.fechaHastaRango.month - 1, this.fechaHastaRango.day);

      for (let d = new Date(desde); d <= hasta; d.setDate(d.getDate() + 1)) {
        // 0 = domingo, 6 = sábado → los saltamos
        if (d.getDay() === 0 || d.getDay() === 6) {
          continue;
        }

        const diaStr = `${d.getFullYear()}-${(d.getMonth() + 1).toString().padStart(2, '0')}-${d.getDate().toString().padStart(2, '0')}`;
        detalles.push({
          atr_fecha_reporte: diaStr,
          atr_tipo: this.facturable,
          atr_usuario: usuario.atr_usuario,
          atr_periodo: this.periodo,
          atr_oficina: this.oficinaSeleccionadaId,
          atr_id_area: this.areaIdFormulario,
          atr_cliente: this.clienteId ?? '',
          atr_id_proyecto: this.proyectoId ?? '',
          atr_horas: this.horas,
          atr_gastos: gastosParaEnviar, //this.gastos,
          atr_desc_tarea: this.descripcion,
          atr_status: 'BOR',
          atr_aprob_n1: null,
          atr_aprob_n2: null,
          atr_usuario_crea: usuario.atr_usuario,
          atr_num_ticket: this.mostrarTicket ? this.ticket : '', 
        });
      }
    } else {
      detalles.push({
        atr_fecha_reporte: this.modeloFecha ? this.convertirADiaString(this.modeloFecha) : '',
        atr_tipo: this.facturable,
        atr_usuario: usuario.atr_usuario,
        atr_periodo: this.periodo,
        atr_oficina: this.oficinaSeleccionadaId,
        atr_id_area: this.areaIdFormulario,
        atr_cliente: this.clienteId ?? '',
        atr_id_proyecto: this.proyectoId ?? '',
        atr_horas: this.horas,
        atr_gastos: gastosParaEnviar, //this.gastos,
        atr_desc_tarea: this.descripcion,
        atr_status: 'BOR',
        atr_aprob_n1: null,
        atr_aprob_n2: null,
        atr_usuario_crea: usuario.atr_usuario,
        atr_num_ticket: this.mostrarTicket ? this.ticket : '', 
      });
    }

    const payload = {
      cabecera: {
        atr_usuario: usuario.atr_usuario,
        atr_id_periodo: this.periodo,
        atr_fecha: this.dia,
        atr_oficina: this.oficinaSeleccionadaId,
        atr_status: 'BOR',
        atr_usuario_crea: usuario.atr_usuario
      },
      detalles
    };
console.log(JSON.stringify(detalles, null, 2));

    const headers = {
      Authorization: `Bearer ${token}`
    };

    this.http.post(enviroment.apiBase + '/timesheet/guardar', payload, {
      headers: new HttpHeaders({
        Authorization: `Bearer ${localStorage.getItem('token')}`,
        "Content-Type": "application/json",
      }), responseType: 'text' as const
    })
      .subscribe({
        next: (res) => {
          this.mensajeExito = res;

          setTimeout(() => {
            this.mensajeExito = '';
          }, 2000);

          this.cargarRegistrosFacturables(usuario.atr_usuario);
          this.cargarRegistrosNoFacturables(usuario.atr_usuario);

          this.dia = '';
          this.clienteId = null;
          this.clienteNombre = '';
          this.proyectoId = '';
          this.proyectoNombre = '';
          this.areaIdFormulario = '';
          this.areaNombreFormulario = '';
          this.horas = null;
          this.gastos = '';
          this.descripcion = '';
          this.modeloFecha = null;
          this.fechaDesdeRango = undefined;
          this.fechaHastaRango = undefined;
          this.flagFechaRango = false;
        },
        error: (err) => {
           console.error('Error al guardar:', err);
          let mensaje = err.error || 'Ocurrió un error al guardar los datos. Verifica que todos los campos estén correctos.';
          mensaje = mensaje.replace(/(\d+)\.00/g, '$1').replace(/\(conn=\d+\)/g, '');
          this.errorMensaje = mensaje;

          setTimeout(() => {
            this.errorMensaje = '';
          }, 2000);
        }
      });
    ;
  }

  eliminarDatos() {
    if (!this.registroSeleccionado) {
      this.errorMensaje = 'No hay registro seleccionado para eliminar.';
      return;
    }

    const usuario = this.auth.obtenerUsuario();
    const token = this.auth.obtenerToken();

    if (!usuario || !usuario.atr_usuario) {
      this.errorMensaje = 'Usuario no válido. Inicie sesión de nuevo.';
      this.router.navigate(['/login']);
      return;
    }

    const payload = {
      atr_id_timesheet: this.registroSeleccionado.id_timesheet,
      atr_fecha_reporte: this.registroSeleccionado.fecha.toISOString().substring(0, 10),
      atr_consecutivo: this.registroSeleccionado.consecutivo,
      atr_usuario: usuario.atr_usuario
    };

    const headers = {
      Authorization: `Bearer ${token}`
    };

    this.http.request('DELETE', enviroment.apiBase + '/timesheet/eliminar', { headers, body: payload, responseType: 'text' as const })
      .subscribe({
        next: (res) => {
          this.mensajeExito = res;

          this.cargarRegistrosFacturables(usuario.atr_usuario);
          this.cargarRegistrosNoFacturables(usuario.atr_usuario);

          setTimeout(() => {
            this.mensajeExito = '';
            this.registroSeleccionado = null;
            if (this.modalEliminar) this.modalEliminar.hide();
          }, 2000);
        },
        error: (err) => {
          console.error('Error al eliminar:', err);
          this.errorMensaje = 'Ocurrió un error al eliminar el registro.';
          setTimeout(() => { this.errorMensaje = ''; }, 2000);
        }
      });
  }

  redirection() {
    this.router.navigate(['/timesheet-dev/timesheet']);
  }

  abrirModalEnvioAprobacion() {
    if (!this.modalEnvioAprobacion) {
      const modalElement = document.getElementById('modalEnvioAprobacion');
      if (modalElement) this.modalEnvioAprobacion = new (window as any).bootstrap.Modal(modalElement);
    }
    this.ocultarBotonEnvio = false;
    this.modalEnvioAprobacion.show();
  }

  confirmarEnvioAprobacion() {
    this.enviandoAprobacion = true;

    const usuario = this.auth.obtenerUsuario();
    const token = this.auth.obtenerToken();
    if (!usuario || !token) {
      this.errorMensaje = 'No se encontró usuario o token, por favor inicie sesión de nuevo.';
      this.enviandoAprobacion = false;
      this.mostrarModalConfirmacion = false;
      return;
    }

    const headers = { 'Authorization': `Bearer ${token}` };

    this.http.post(enviroment.apiBase + '/timesheet/enviar-aprobacion', { usuario: usuario.atr_usuario, periodo: this.periodo }, { headers, responseType: 'text' })
      .subscribe({
        next: (res) => {
          this.enviandoAprobacion = false;
          this.mostrarModalConfirmacion = false;
          this.bloquearSeleccion = true;

          // Recargar registros
          this.cargarRegistrosFacturables(usuario.atr_usuario);
          this.cargarRegistrosNoFacturables(usuario.atr_usuario);
          this.cargarComentariosFacturables(usuario.atr_usuario);
          this.cargarComentariosNoFacturables(usuario.atr_usuario);
          this.mensajeExito = 'Se envió correctamente a aprobación';

          setTimeout(() => {
            if (this.modalEnvioAprobacion) this.modalEnvioAprobacion.hide();
          }, 2000);

        },
        error: (err) => {
          this.enviandoAprobacion = false;
          this.mostrarModalConfirmacion = false;

          let msg = (err?.error || err?.message || 'Error desconocido').replace(/^\(conn=.*?\)\s*/, '').replace(/\.00/g, '');  
          this.errorMensaje = msg;
          this.ocultarBotonEnvio = true;

          setTimeout(() => {
            this.errorMensaje = '';
          }, 2000);

        }
      });
  }

  evaluarBloqueo() {
    // Solo bloquear si todos los registros NO están en estado BOR o DEV
    const hayModificablesFact = this.registrosFacturables.some(r => r.status === 'BOR' || r.status === 'DEV');
    const hayModificablesNoFact = this.registrosNoFacturables.some(r => r.status === 'BOR' || r.status === 'DEV');

    // Bloquear selección solo si NO hay ningún registro modificable
    this.bloquearSeleccion = !(hayModificablesFact || hayModificablesNoFact);
  }

  // Devuelve true si hay al menos un registro BOR
  tieneRegistroBOR(): boolean {
    if (this.registrosFacturables.length === 0 && this.registrosNoFacturables.length === 0) {
      return true;
    }
    const fact = this.registrosFacturables || [];
    const noFact = this.registrosNoFacturables || [];
    return fact.concat(noFact).some(r => r.status === 'BOR' || r.status === 'DEV');
  }

  cargarComentariosFacturables(usuarioId: string) {
    this.http.post<any[]>(enviroment.apiBase + '/timesheet/comentarios', { tipo: 'F', usuario: usuarioId })
      .subscribe({
        next: (data) => {
          this.comentarios = (data ?? [])
            .filter(r => (r.atr_Comentarios ?? '').trim().length > 0)
            .map(r => ({
              usuario: r.atr_UsuarioModif,
              mensaje: r.atr_Comentarios!.trim(),
              proyecto: r.atr_proyectoNombre
            }));
        },
        error: (err) => {
          console.error('Error cargando facturables:', err);
          this.registrosFacturables = [];
        }
      });
  }

  cargarComentariosNoFacturables(usuarioId: string) {
    this.http.post<any[]>(enviroment.apiBase + '/timesheet/comentarios', { tipo: 'N', usuario: usuarioId })
      .subscribe({
        next: (data) => {
          this.comentariosNoFacturables = (data ?? [])
            .filter(r => (r.atr_Comentarios ?? '').trim().length > 0)
            .map(r => ({
              usuario: r.atr_UsuarioModif,
              mensaje: r.atr_Comentarios!.trim(),
              proyecto: r.atr_proyectoNombre
            }));
        },
        error: (err) => {
          console.error('Error cargando facturables:', err);
          this.registrosFacturables = [];
        }
      });
  }
  

  cerrarSesion() {
    const modalElement = document.getElementById('modalCerrarSesion');
    const modalInstance = bootstrap.Modal.getInstance(modalElement);
    if (modalInstance) {
      modalInstance.hide();
    }
    const backdrop = document.querySelector('.modal-backdrop');
    if (backdrop) {
      backdrop.remove();
    }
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