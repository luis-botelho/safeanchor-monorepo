import { useEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";

import { useAuth } from "../context/AuthContext";
import Avatar from "./Avatar";
import Icon from "./Icon";

function navFor(user) {
  if (["DIRECTOR", "ADMIN"].includes(user?.roleKey)) {
    return [
      {
        title: "Diretoria",
        items: [
          { to: "/director", label: "Visão geral", icon: "dashboard" },
          { to: "/director/responses", label: "Respostas da pesquisa", icon: "doc" },
          { to: "/director/reviews", label: "Avaliações", icon: "star" },
          { to: "/director/users", label: "Usuários e papéis", icon: "users" },
          { to: "/director/audit", label: "Auditoria", icon: "check" },
        ],
      },
      {
        title: "Produto",
        items: [
          { to: "/pesquisa", label: "Ver pesquisa pública", icon: "send" },
          { to: "/profile", label: "Minha conta", icon: "user" },
        ],
      },
    ];
  }

  if (user?.persona === "SERVICE_PROVIDER") {
    return [
      {
        title: "Visão geral",
        items: [{ to: "/dashboard", label: "Dashboard", icon: "dashboard" }],
      },
      {
        title: "Atendimento",
        items: [
          { to: "/service-requests", label: "Solicitações recebidas", icon: "send" },
          { to: "/inspections", label: "Inspeções", icon: "check" },
        ],
      },
      {
        title: "Oportunidades",
        items: [
          { to: "/jobs", label: "Jobs & Crew", icon: "wrench" },
          { to: "/provider/academy", label: "Academy", icon: "doc" },
          { to: "/provider/ai", label: "IA do prestador", icon: "star" },
        ],
      },
      {
        title: "Reputação",
        items: [
          { to: "/profile", label: "Perfil profissional", icon: "user" },
          ...(user.partyId
            ? [
                {
                  to: `/providers/${user.partyId}`,
                  label: "Perfil verificado",
                  icon: "star",
                },
              ]
            : []),
          {
            to: `/service-providers/${user.providerId || "prov-carlos"}`,
            label: "Página pública (demonstração)",
            icon: "users",
          },
        ],
      },
      {
        title: "Comunidade",
        items: [
          { to: "/marketplace", label: "Marketplace", icon: "shopping" },
          { to: "/events", label: "Eventos", icon: "calendar" },
          { to: "/community", label: "Comunidade", icon: "message" },
        ],
      },
    ];
  }

  if (user?.persona === "MARINA") {
    return [
      {
        title: "Gestão",
        items: [
          { to: "/marina/dashboard", label: "Dashboard", icon: "dashboard" },
          {
            to: `/marinas/${user.marinaId || "marin-costa-azul"}`,
            label: "Minha marina",
            icon: "anchor",
          },
        ],
      },
      {
        title: "Operação",
        items: [
          { to: "/marina/fleet", label: "Frota", icon: "fleet" },
          { to: "/marina/team", label: "Equipe", icon: "users" },
          { to: "/marina/reservations", label: "Reservas", icon: "calendar" },
          { to: "/marina/services", label: "Serviços", icon: "send" },
          {
            to: "/marina/services/catalog",
            label: "Catálogo",
            icon: "shopping",
          },
        ],
      },
      {
        title: "Inteligência",
        items: [
          { to: "/marina/ai", label: "IA da marina", icon: "star" },
          { to: "/marina/plan", label: "Plano B2B", icon: "shopping" },
        ],
      },
      {
        title: "Comunidade",
        items: [
          { to: "/marketplace", label: "Marketplace", icon: "shopping" },
          { to: "/events", label: "Eventos", icon: "calendar" },
          { to: "/service-providers", label: "Prestadores", icon: "users" },
          { to: "/community", label: "Comunidade", icon: "message" },
        ],
      },
      {
        title: "Conta",
        items: [{ to: "/profile", label: "Perfil", icon: "user" }],
      },
    ];
  }

  return [
    {
      title: "Gestão",
      items: [
        { to: "/dashboard", label: "Dashboard", icon: "dashboard" },
        { to: "/fleet", label: "Minha frota", icon: "fleet" },
        { to: "/maintenance", label: "Manutenção", icon: "wrench" },
        { to: "/documents", label: "Documentos", icon: "doc" },
      ],
    },
    {
      title: "Planejamento",
      items: [
        { to: "/trips", label: "Viagens", icon: "locationPin" },
        { to: "/trips/new", label: "Planejar viagem", icon: "plus" },
        { to: "/boat-rentals", label: "Boat rentals", icon: "boat" },
      ],
    },
    {
      title: "Serviços",
      items: [
        { to: "/service-providers", label: "Prestadores", icon: "users" },
        { to: "/service-requests", label: "Solicitações", icon: "send" },
        { to: "/marinas", label: "Marinas", icon: "anchor" },
        { to: "/marketplace", label: "Marketplace", icon: "shopping" },
      ],
    },
    {
      title: "Comunidade",
      items: [
        { to: "/events", label: "Eventos", icon: "calendar" },
        { to: "/community", label: "Comunidade", icon: "message" },
        { to: "/ecosystem", label: "Ecossistema", icon: "fleet" },
      ],
    },
    {
      title: "Conta",
      items: [{ to: "/profile", label: "Perfil", icon: "user" }],
    },
  ];
}

export default function AppShell() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const mainRef = useRef(null);
  const menuButtonRef = useRef(null);

  const navSections = navFor(user);

  useEffect(() => {
    setMenuOpen(false);
    mainRef.current?.focus();
  }, [pathname]);

  useEffect(() => {
    if (!menuOpen) return;

    function handleKeyDown(event) {
      if (event.key === "Escape") {
        setMenuOpen(false);
        menuButtonRef.current?.focus();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [menuOpen]);

  function handleLogout() {
    logout();
    navigate("/login");
  }

  return (
    <div className="app-shell">
      <a className="skip-link" href="#conteudo">
        Pular para o conteúdo
      </a>
      <aside
        id="app-sidebar"
        className={`app-shell__sidebar ${menuOpen ? "app-shell__sidebar--open" : ""}`}
      >
        <div className="app-shell__brand">
          <span className="app-shell__brand-mark">
            <Icon name="anchor" size={22} />
          </span>
          <span className="app-shell__brand-name">SafeAnchor</span>
        </div>

        <nav className="app-shell__nav" aria-label="Navegação principal">
          {navSections.map((section) => (
            <div className="app-shell__section" key={section.title}>
              <span className="app-shell__section-title">{section.title}</span>
              {section.items.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    `app-shell__link ${isActive ? "app-shell__link--active" : ""}`
                  }
                  onClick={() => setMenuOpen(false)}
                >
                  <Icon name={item.icon} size={18} />
                  <span>{item.label}</span>
                </NavLink>
              ))}
            </div>
          ))}
        </nav>

        <div className="app-shell__footer">
          <span className="app-shell__version">
            SafeAnchor · dados reais e demonstração
          </span>
          <Link className="app-shell__privacy" to="/privacidade">
            Privacidade e LGPD
          </Link>
        </div>
      </aside>

      {menuOpen && (
        <button
          type="button"
          className="app-shell__backdrop"
          aria-label="Fechar menu"
          onClick={() => setMenuOpen(false)}
        />
      )}

      <div className="app-shell__main">
        <header className="topbar">
          <button
            ref={menuButtonRef}
            className="topbar__menu"
            onClick={() => setMenuOpen((open) => !open)}
            aria-label={menuOpen ? "Fechar menu" : "Abrir menu"}
            aria-expanded={menuOpen}
            aria-controls="app-sidebar"
          >
            <Icon name="menu" size={22} />
          </button>
          <div className="topbar__greeting">
            <span className="topbar__hello">Olá,</span>
            <strong>{user?.name || "Proprietário"}</strong>
          </div>
          <div className="topbar__account">
            <span className="topbar__location">
              <Icon name="user" size={15} />
              {user?.email}
            </span>
            <Avatar initials={user?.initials || "U"} size={36} />
            <button
              className="topbar__logout"
              onClick={handleLogout}
              aria-label="Sair"
              title="Sair"
            >
              <Icon name="logout" size={18} />
            </button>
          </div>
        </header>

        <main
          id="conteudo"
          ref={mainRef}
          className="app-shell__content"
          tabIndex={-1}
        >
          <Outlet />
        </main>
      </div>
    </div>
  );
}