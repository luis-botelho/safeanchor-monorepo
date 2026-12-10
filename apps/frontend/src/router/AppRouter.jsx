import { Navigate, Route, Routes } from "react-router-dom";

import DirectorRoute from "../components/DirectorRoute";
import ProtectedRoute from "../components/ProtectedRoute";
import SeoRoute from "../seo/SeoRoute";

import Intro from "../views/Intro";
import LoginPage from "../views/LoginPage";
import RegisterPage from "../views/RegisterPage";
import ResearchPage from "../views/ResearchPage";
import PrivacyPage from "../views/PrivacyPage";

import DashboardPage from "../views/PersonaDashboardPage";
import FleetPage from "../views/FleetPage";
import VesselDetailPage from "../views/VesselDetailPage";
import MaintenancePage from "../views/MaintenancePage";
import CreateReviewPage from "../views/CreateReviewPage";
import DocumentsPage from "../views/DocumentsPage";
import CreateDocumentPage from "../views/CreateDocumentPage";
import ServiceProvidersPage from "../views/ServiceProvidersPage";
import ProviderProfilePage from "../views/ProviderProfilePage";
import ProviderReputationPage from "../views/ProviderReputationPage";
import ServiceRequestsPage from "../views/ServiceRequestsPage";
import NewServiceRequestPage from "../views/NewServiceRequestPage";
import MarinasPage from "../views/MarinasPage";
import MarinaDetailPage from "../views/MarinaDetailPage";
import MarinaDashboardPage from "../views/MarinaDashboardPage";
import MarinaFleetPage from "../views/MarinaFleetPage";
import MarinaTeamPage from "../views/MarinaTeamPage";
import MarinaServicesPage from "../views/MarinaServicesPage";
import MarinaServiceCatalogPage from "../views/MarinaServiceCatalogPage";
import MarketplacePage from "../views/MarketplacePage";
import EventsPage from "../views/EventsPage";
import CommunityPage from "../views/CommunityPage";
import ProfilePage from "../views/ProfilePage";
import TripsPage from "../views/TripsPage";
import TripPlannerPage from "../views/TripPlannerPage";
import TripDetailPage from "../views/TripDetailPage";
import BoatRentalsPage from "../views/BoatRentalsPage";
import BoatRentalDetailPage from "../views/BoatRentalDetailPage";
import JobsPage from "../views/JobsPage";
import ProviderAcademyPage from "../views/ProviderAcademyPage";
import ProviderAIPage from "../views/ProviderAIPage";
import MarinaReservationsPage from "../views/MarinaReservationsPage";
import MarinaAIPage from "../views/MarinaAIPage";
import MarinaPlanPage from "../views/MarinaPlanPage";
import EcosystemPage from "../views/EcosystemPage";
import ServiceRequestDetailPage from "../views/ServiceRequestDetailPage";
import CreateVesselPage from "../views/CreateVesselPage";
import CreateMaintenancePage from "../views/CreateMaintenancePage";
import InspectionsPage from "../views/InspectionsPage";
import InspectionDetailPage from "../views/InspectionDetailPage";
import NewInspectionPage from "../views/NewInspectionPage";
import DirectorDashboardPage from "../views/DirectorDashboardPage";
import DirectorResponsesPage from "../views/DirectorResponsesPage";
import DirectorReviewsPage from "../views/DirectorReviewsPage";
import DirectorUsersPage from "../views/DirectorUsersPage";
import DirectorAuditPage from "../views/DirectorAuditPage";

export default function AppRouter() {
  return (
    <>
      <SeoRoute />
      <Routes>
      {/* Públicas */}
      <Route path="/" element={<Intro />} />
      <Route path="/pesquisa" element={<ResearchPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/privacidade" element={<PrivacyPage />} />

      {/* Diretoria: autorização real por role, não por persona */}
      <Route element={<DirectorRoute />}>
        <Route path="/director" element={<DirectorDashboardPage />} />
        <Route path="/director/responses" element={<DirectorResponsesPage />} />
        <Route path="/director/reviews" element={<DirectorReviewsPage />} />
        <Route path="/director/users" element={<DirectorUsersPage />} />
        <Route path="/director/audit" element={<DirectorAuditPage />} />
      </Route>

      {/* Protegidas */}
      <Route element={<ProtectedRoute />}>
        <Route path="/dashboard" element={<DashboardPage />} />

        <Route path="/fleet" element={<FleetPage />} />
        <Route path="/fleet/:id" element={<VesselDetailPage />} />
        <Route path="/fleet/new" element={<CreateVesselPage />} />

        <Route path="/maintenance" element={<MaintenancePage />} />
        <Route path="/maintenance/new" element={<CreateMaintenancePage />} />
        <Route path="/maintenance/:id/review" element={<CreateReviewPage />} />

        <Route path="/documents/new" element={<CreateDocumentPage />} />
        <Route path="/documents" element={<DocumentsPage />} />

        <Route path="/service-providers" element={<ServiceProvidersPage />} />
        <Route path="/service-providers/:id" element={<ProviderProfilePage />} />
        <Route path="/providers/:partyId" element={<ProviderReputationPage />} />
        <Route path="/service-requests" element={<ServiceRequestsPage />} />
        <Route path="/service-requests/new" element={<NewServiceRequestPage />} />
        <Route path="/service-requests/:id" element={<ServiceRequestDetailPage />} />

        <Route path="/trips" element={<TripsPage />} />
        <Route path="/trips/new" element={<TripPlannerPage />} />
        <Route path="/trips/:id" element={<TripDetailPage />} />

        <Route path="/boat-rentals" element={<BoatRentalsPage />} />
        <Route path="/boat-rentals/:id" element={<BoatRentalDetailPage />} />

        <Route path="/jobs" element={<JobsPage />} />
        <Route path="/provider/academy" element={<ProviderAcademyPage />} />
        <Route path="/provider/ai" element={<ProviderAIPage />} />

        <Route path="/inspections" element={<InspectionsPage />} />
        <Route path="/inspections/new" element={<NewInspectionPage />} />
        <Route path="/inspections/:id" element={<InspectionDetailPage />} />

        <Route path="/marina/reservations" element={<MarinaReservationsPage />} />
        <Route path="/marina/ai" element={<MarinaAIPage />} />
        <Route path="/marina/plan" element={<MarinaPlanPage />} />

        <Route path="/ecosystem" element={<EcosystemPage />} />

        <Route path="/marinas" element={<MarinasPage />} />
        <Route path="/marinas/:id" element={<MarinaDetailPage />} />

        <Route path="/marina/dashboard" element={<MarinaDashboardPage />} />
        <Route path="/marina/fleet" element={<MarinaFleetPage />} />
        <Route path="/marina/team" element={<MarinaTeamPage />} />
        <Route path="/marina/services" element={<MarinaServicesPage />} />
        <Route
          path="/marina/services/catalog"
          element={<MarinaServiceCatalogPage />}
        />

        <Route path="/marketplace" element={<MarketplacePage />} />
        <Route path="/events" element={<EventsPage />} />
        <Route path="/community" element={<CommunityPage />} />
        <Route path="/profile" element={<ProfilePage />} />
      </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}