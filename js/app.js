(function () {
  "use strict";

  /* ------------------------------------------------------------------
     CONFIG · Único punto de edición de los datos del evento.
     ------------------------------------------------------------------ */
  const CONFIG = {
    festejada: "Leyla",
    // Fecha y hora del evento en formato ISO con huso de México (UTC-6).
    fechaEvento: "2026-08-14T14:00:00-06:00",
    // Teléfono en formato internacional, sin signos, para el enlace de WhatsApp.
    whatsapp: "5217331692928"
  };

  /* ------------------------------------------------------------------
     Utilidades
     ------------------------------------------------------------------ */
  const $  = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));

  // Respeta la preferencia del sistema y reacciona si cambia en caliente.
  const consultaMovimiento = window.matchMedia("(prefers-reduced-motion: reduce)");
  let movimientoReducido = consultaMovimiento.matches;
  consultaMovimiento.addEventListener("change", e => { movimientoReducido = e.matches; });

  // Marca que hay JS disponible (habilita los estados iniciales del revelado).
  document.documentElement.classList.remove("no-js");
  document.documentElement.classList.add("js");

  /* ==================================================================
     1. SCROLL: parallax del héroe + marea + cinta horizontal
     Un único listener con requestAnimationFrame para no bloquear el hilo.
     ================================================================== */
  const capas = $$("[data-parallax]");
  const cinta = $("#cinta");
  let tick = false;

  function alDesplazar() {
    const y = window.scrollY;
    const alturaTotal = document.documentElement.scrollHeight - window.innerHeight;
    const progreso = alturaTotal > 0 ? Math.min(y / alturaTotal, 1) : 0;

    // Elemento firma: la marea sube conforme avanza la lectura.
    document.documentElement.style.setProperty("--marea", progreso.toFixed(3));

    if (!movimientoReducido) {
      // Parallax vertical: cada capa se mueve a su propia velocidad.
      if (y < window.innerHeight * 1.2) {
        capas.forEach(capa => {
          const v = parseFloat(capa.dataset.parallax) || 0;
          capa.style.transform = "translate3d(0," + (y * v).toFixed(2) + "px,0)";
        });
      }
      // Desplazamiento en eje X ligado al scroll vertical.
      if (cinta) cinta.style.transform = "translate3d(" + (-y * 0.14).toFixed(2) + "px,0,0)";
    }
    tick = false;
  }

  window.addEventListener("scroll", () => {
    if (!tick) { tick = true; requestAnimationFrame(alDesplazar); }
  }, { passive: true });
  alDesplazar();

  /* ==================================================================
     2. REVELADO AL ENTRAR EN PANTALLA (IntersectionObserver)
     ================================================================== */
  const revelables = $$(".revelar");
  if ("IntersectionObserver" in window) {
    const observador = new IntersectionObserver((entradas, obs) => {
      entradas.forEach(entrada => {
        if (entrada.isIntersecting) {
          entrada.target.classList.add("visible");
          obs.unobserve(entrada.target); // una sola vez: menos trabajo en scroll
        }
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -8% 0px" });
    revelables.forEach(el => observador.observe(el));
  } else {
    revelables.forEach(el => el.classList.add("visible")); // respaldo
  }

  /* ==================================================================
     3. CUENTA REGRESIVA
     Los dígitos son decorativos (aria-hidden); el resumen accesible se
     actualiza solo cuando cambia el día para no saturar al lector.
     ================================================================== */
  (function cuentaRegresiva() {
    const destino = new Date(CONFIG.fechaEvento).getTime();
    const salidas = {
      dias:  $("#c-dias"),
      horas: $("#c-horas"),
      min:   $("#c-min"),
      seg:   $("#c-seg")
    };
    const resumen = $("#conteo-accesible");
    if (!salidas.dias || isNaN(destino)) return;

    let ultimoDia = null;
    const dosDigitos = n => String(n).padStart(2, "0");

    function refrescar() {
      const restante = destino - Date.now();

      if (restante <= 0) {
        Object.values(salidas).forEach(el => { el.textContent = "00"; });
        if (resumen) resumen.textContent = "¡Hoy es el gran día!";
        clearInterval(reloj);
        return;
      }

      const seg   = Math.floor(restante / 1000);
      const dias  = Math.floor(seg / 86400);
      const horas = Math.floor((seg % 86400) / 3600);
      const min   = Math.floor((seg % 3600) / 60);
      const segs  = seg % 60;

      salidas.dias.textContent  = dosDigitos(dias);
      salidas.horas.textContent = dosDigitos(horas);
      salidas.min.textContent   = dosDigitos(min);
      salidas.seg.textContent   = dosDigitos(segs);

      if (resumen && dias !== ultimoDia) {
        ultimoDia = dias;
        resumen.textContent = "Faltan " + dias + (dias === 1 ? " día" : " días") + " para la celebración.";
      }
    }

    refrescar();
    const reloj = setInterval(refrescar, 1000);
  })();

  /* ==================================================================
     4. CARRUSEL
     Teclado (←/→), flechas, puntos, gesto táctil, autoavance que se
     pausa al interactuar, al pasar el apuntador o al ocultarse la pestaña.
     ================================================================== */
  (function carrusel() {
    const raiz    = $("#carrusel");
    const pista   = $("#pista");
    if (!raiz || !pista) return;

    const laminas = $$(".carrusel__lamina", pista);
    const puntos  = $("#puntos");
    const estado  = $("#carrusel-estado");
    const total   = laminas.length;
    let indice = 0;
    let autoplay = null;

    // Construcción de los puntos indicadores
    laminas.forEach((_, i) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "carrusel__punto";
      b.setAttribute("role", "tab");
      b.setAttribute("aria-label", "Ir a la imagen " + (i + 1) + " de " + total);
      b.addEventListener("click", () => { ir(i); reiniciarAuto(); });
      puntos.appendChild(b);
    });
    const listaPuntos = $$(".carrusel__punto", puntos);

    function ir(nuevo) {
      indice = (nuevo + total) % total;
      pista.style.transform = "translate3d(" + (-indice * 100) + "%,0,0)";
      listaPuntos.forEach((p, i) => p.setAttribute("aria-selected", String(i === indice)));
      // Solo la lámina visible es alcanzable por teclado/lector.
      laminas.forEach((l, i) => l.toggleAttribute("inert", i !== indice));
      if (estado) estado.textContent = "Imagen " + (indice + 1) + " de " + total;
    }

    function iniciarAuto() {
      if (movimientoReducido) return;
      autoplay = setInterval(() => ir(indice + 1), 6000);
    }
    function detenerAuto() { clearInterval(autoplay); autoplay = null; }
    function reiniciarAuto() { detenerAuto(); iniciarAuto(); }

    $("#prev").addEventListener("click", () => { ir(indice - 1); reiniciarAuto(); });
    $("#next").addEventListener("click", () => { ir(indice + 1); reiniciarAuto(); });

    // Teclado: el carrusel es un grupo enfocable con flechas ←/→
    raiz.setAttribute("tabindex", "0");
    raiz.addEventListener("keydown", e => {
      if (e.key === "ArrowLeft")  { e.preventDefault(); ir(indice - 1); reiniciarAuto(); }
      if (e.key === "ArrowRight") { e.preventDefault(); ir(indice + 1); reiniciarAuto(); }
    });

    // Pausa al interactuar (WCAG 2.2.2) y al ocultar la pestaña
    raiz.addEventListener("mouseenter", detenerAuto);
    raiz.addEventListener("mouseleave", iniciarAuto);
    raiz.addEventListener("focusin", detenerAuto);
    raiz.addEventListener("focusout", iniciarAuto);
    document.addEventListener("visibilitychange", () => {
      document.hidden ? detenerAuto() : iniciarAuto();
    });

    // Gesto táctil horizontal
    let inicioX = 0, inicioY = 0, arrastrando = false;
    pista.addEventListener("touchstart", e => {
      inicioX = e.touches[0].clientX; inicioY = e.touches[0].clientY; arrastrando = true;
      detenerAuto();
    }, { passive: true });
    pista.addEventListener("touchend", e => {
      if (!arrastrando) return;
      arrastrando = false;
      const dx = e.changedTouches[0].clientX - inicioX;
      const dy = e.changedTouches[0].clientY - inicioY;
      // Solo cuenta como gesto si es claramente horizontal.
      if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) ir(indice + (dx < 0 ? 1 : -1));
      iniciarAuto();
    }, { passive: true });

    ir(0);
    iniciarAuto();
  })();

  /* ==================================================================
     5. NAVEGACIÓN POR PUNTOS: marca la sección activa
     ================================================================== */
  (function navegacion() {
    const enlaces = $$(".nav-puntos__enlace");
    const secciones = enlaces
      .map(a => document.getElementById(a.getAttribute("href").slice(1)))
      .filter(Boolean);
    if (!secciones.length || !("IntersectionObserver" in window)) return;

    const obs = new IntersectionObserver(entradas => {
      entradas.forEach(e => {
        if (!e.isIntersecting) return;
        enlaces.forEach(a => {
          const activo = a.getAttribute("href") === "#" + e.target.id;
          a.setAttribute("aria-current", String(activo));
        });
      });
    }, { rootMargin: "-45% 0px -45% 0px" });

    secciones.forEach(s => obs.observe(s));
  })();

  /* ==================================================================
     6. FORMULARIO DE CONFIRMACIÓN
     Validación propia (novalidate) con mensajes en español, foco en el
     primer error y envío por WhatsApp con el resumen ya redactado.
     ================================================================== */
  (function rsvp() {
    const form = $("#form-rsvp");
    if (!form) return;

    const estado = $("#estado-rsvp");
    const campos = {
      nombre:     { el: $("#nombre"),     err: $("#err-nombre") },
      asistencia: { el: $("#asistencia"), err: $("#err-asistencia") },
      personas:   { el: $("#personas"),   err: $("#err-personas") }
    };

    function marcarError(campo, mensaje) {
      campo.err.textContent = mensaje;
      campo.el.setAttribute("aria-invalid", mensaje ? "true" : "false");
      return !mensaje;
    }

    function validar() {
      let primerError = null;

      const nombre = campos.nombre.el.value.trim();
      if (!marcarError(campos.nombre, nombre.length < 3 ? "Escribe tu nombre completo." : ""))
        primerError = primerError || campos.nombre.el;

      const asiste = campos.asistencia.el.value;
      if (!marcarError(campos.asistencia, !asiste ? "Elige si podrás acompañarnos." : ""))
        primerError = primerError || campos.asistencia.el;

      const personas = parseInt(campos.personas.el.value, 10);
      const errorPersonas = (asiste === "si" && (!personas || personas < 1 || personas > 6))
        ? "Indica de 1 a 6 personas." : "";
      if (!marcarError(campos.personas, errorPersonas))
        primerError = primerError || campos.personas.el;

      if (primerError) primerError.focus();
      return !primerError;
    }

    // Limpia el error en cuanto la persona corrige el campo.
    Object.values(campos).forEach(c => {
      c.el.addEventListener("input", () => {
        if (c.el.getAttribute("aria-invalid") === "true") marcarError(c, "");
      });
    });

    form.addEventListener("submit", e => {
      e.preventDefault();
      if (!validar()) {
        estado.textContent = "Revisa los campos marcados para continuar.";
        return;
      }

      const asiste = campos.asistencia.el.value === "si";
      const texto =
        "Confirmación XV de " + CONFIG.festejada + "%0A" +
        "Nombre: " + encodeURIComponent(campos.nombre.el.value.trim()) + "%0A" +
        "Asistencia: " + (asiste ? "Sí" : "No podré") + "%0A" +
        (asiste ? "Personas: " + campos.personas.el.value + "%0A" : "") +
        ($("#mensaje").value.trim() ? "Mensaje: " + encodeURIComponent($("#mensaje").value.trim()) : "");

      estado.textContent = asiste
        ? "¡Listo! Abrimos WhatsApp para enviar tu confirmación."
        : "Gracias por avisarnos. Abrimos WhatsApp para enviar tu respuesta.";

      window.open("https://wa.me/" + CONFIG.whatsapp + "?text=" + texto, "_blank", "noopener");
    });
  })();

})();