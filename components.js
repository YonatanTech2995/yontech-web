(function () {
    const script = document.currentScript;
    const base = (script && script.getAttribute("data-base")) || "";

    const headerHTML = `
    <header>
        <a href="${base}index.html" class="logo">
            <img src="${base}Recursos/logo.png" alt="Logo YONTECH INNOVATIONS" width="250">
        </a>
        <h1 class="titulo">YONATAN DIAZ</h1>
        <nav class="navegacion">
            <ul class="listanavegacion">
                <li><a href="https://yonatandiaz.com">Inicio</a></li>
                <li><a href="${base}index.html#software">Software</a></li>
                <li><a href="${base}index.html#ajedrez">Ajedrez</a></li>
                <li><a href="${base}Leo-con-alegria/">Educación</a></li>
                <li class="contacto"><a href="#footer-contacto">Contacto</a></li>
            </ul>
        </nav>
        <div></div>
    </header>`;

    const footerHTML = `
    <footer id="footer-contacto" class="footer">
        <div class="footer-redes">
            <!-- Chess.com -->
            <a href="https://www.chess.com/member/yonatan_diaz" target="_blank" rel="noopener noreferrer"
                aria-label="Chess.com" title="Chess.com">
                <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path
                        d="M12 2a3.5 3.5 0 0 0-3.5 3.5c0 1.24.65 2.33 1.62 2.95L8.5 13h7l-1.62-4.55A3.49 3.49 0 0 0 15.5 5.5 3.5 3.5 0 0 0 12 2Zm-4.5 13-1.5 3h12l-1.5-3h-9ZM5 19v2h14v-2H5Z" />
                </svg>
            </a>
            <!-- YouTube -->
            <a href="https://www.youtube.com/@YonatanDiaz26" target="_blank" rel="noopener noreferrer"
                aria-label="YouTube" title="YouTube">
                <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path
                        d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.5 12 3.5 12 3.5s-7.5 0-9.4.6A3 3 0 0 0 .5 6.2 31.4 31.4 0 0 0 0 12a31.4 31.4 0 0 0 .5 5.8 3 3 0 0 0 2.1 2.1c1.9.6 9.4.6 9.4.6s7.5 0 9.4-.6a3 3 0 0 0 2.1-2.1A31.4 31.4 0 0 0 24 12a31.4 31.4 0 0 0-.5-5.8ZM9.6 15.6V8.4l6.3 3.6-6.3 3.6Z" />
                </svg>
            </a>
            <!-- WhatsApp -->
            <a href="https://wa.me/573166319831" target="_blank" rel="noopener noreferrer" aria-label="WhatsApp"
                title="WhatsApp">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"
                    stroke-linejoin="round" aria-hidden="true">
                    <path
                        d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
                </svg>
            </a>
        </div>
        <p class="footer-copy">© 2026 Yonatan Diaz — Yontech Innovations. Todos los derechos reservados.</p>
        <div>
            <a href="${base}Entradas/Privacidad.html" class="footer-privacidad-terminos">Privacidad</a>
            <a href="${base}Entradas/Terminos.html" class="footer-privacidad-terminos">Términos</a>
        </div>
    </footer>`;

    document.addEventListener("DOMContentLoaded", function () {
        document.body.insertAdjacentHTML("afterbegin", headerHTML);
        document.body.insertAdjacentHTML("beforeend", footerHTML);
    });
})();
