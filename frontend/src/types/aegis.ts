export type ServiceType = 'POLICE' | 'FIRE' | 'HOSPITAL' | 'COAST_GUARD';

export type Severity = 'Critical' | 'High' | 'Medium' | 'Low';

export type IncidentLifecycle = 'Open' | 'On Hold' | 'Dispatched' | 'On Scene' | 'Resolved';

export type DispatchStage =
  | 'Assigned'
  | 'Accepted'
  | 'En Route'
  | 'On Scene'
  | 'Completed';

export type UnitAvailability = 'Available' | 'Busy' | 'Maintenance' | 'Offline';

export type TriageLevel = 'Critical' | 'Urgent' | 'Moderate' | 'Minor' | 'Deceased';

export type CareStage =
  | 'ON_SCENE'
  | 'IN_TRANSIT'
  | 'ADMITTED'
  | 'STABILIZED'
  | 'DISCHARGED';

export type LogType = 'SYSTEM_AUDIT' | 'FIELD_NOTE' | 'SAFETY_ADVISORY';

export type LogSeverityLevel = 'INFO' | 'WARNING' | 'CRITICAL';

export type UserRole =
  | 'Admin'
  | 'Dispatcher'
  | 'PoliceLead'
  | 'HospitalLead'
  | 'FireLead'
  | 'CoastGuardLead';

export type VehicleKind = 'PoliceCar' | 'Ambulance' | 'FireTruck' | 'RescueBoat';

export type RescueStatus =
  | 'Rescued'
  | 'In Transit'
  | 'Critical Care'
  | 'Stable'
  | 'Sheltered'
  | 'Missing';

export type AdvisoryCategory = 'Public' | 'Marine' | 'Hazmat' | 'Traffic';

export type TableDensity = 'Compact' | 'Standard' | 'Comfortable';

export interface Incident {
  id: string;
  title: string;
  location: string;
  sectorId: string;
  service: ServiceType;
  severity: Severity;
  status: IncidentLifecycle;
  reportedAt: string;
  createdAtIso?: string;
  callerName?: string;
  callerPhone?: string;
  archived?: boolean;
  summary: string;
  mapX: number; // percentage 0..100
  mapY: number; // percentage 0..100
  latitude?: number;
  longitude?: number;
}

export interface ResponseUnit {
  code: string;
  callsign?: string;
  vehicle: string;
  team: string;
  service: ServiceType;
  stationName: string;
  capabilities?: string[];
  availability: UnitAvailability;
  mapX: number;
  mapY: number;
  latitude?: number;
  longitude?: number;
}

export interface DispatchRecord {
  id: string;
  unitCode: string;
  service: ServiceType;
  incidentId: string;
  location: string;
  assignedTime: string;
  createdAtIso?: string;
  etaMinutes: number;
  stage: DispatchStage;
  routeMode?: 'Land' | 'Marine' | 'Air-Med';
  notes?: string;
}

export interface Station {
  id: string;
  name: string;
  service: ServiceType;
  zone: string;
  address?: string;
  contact: string;
  operationalStatus?: 'Active' | 'Inactive';
  capacityUsed: number;
  capacityTotal: number;
  capacityUnit: string;
  mapX: number;
  mapY: number;
  latitude?: number;
  longitude?: number;
}

export interface Casualty {
  id: string;
  incidentId: string;
  patientName: string;
  age: number;
  gender?: 'Male' | 'Female' | 'Other' | 'Unspecified';
  injurySummary: string;
  triage: TriageLevel;
  hospital: string;
  assignmentType?: 'Hospital' | 'Shelter';
  careStatus: string;
  careStage?: CareStage;
  rescueStatus?: RescueStatus;
}

export interface IncidentLog {
  id: string;
  incidentId: string;
  timestamp: string;
  actor: string;
  role: string;
  service: ServiceType;
  logType?: LogType;
  severityLevel?: LogSeverityLevel;
  message: string;
}

export interface Advisory {
  id: string;
  title: string;
  sector: string;
  service: ServiceType;
  category?: AdvisoryCategory;
  severity: Severity;
  timestamp: string;
  message: string;
}

export interface AuditEntry {
  id: string;
  timestamp: string;
  createdAtIso?: string;
  action: string;
  service: ServiceType;
  actor: string;
  role: UserRole;
  outcome: 'Escalated' | 'Accepted' | 'Completed' | 'Resolved' | 'Cancelled';
}

export interface OperatorUser {
  id: string;
  name: string;
  username?: string;
  email: string;
  role: UserRole;
  serviceType?: ServiceType | 'ALL';
  active: boolean;
  sector: string;
  terminal: string;
  passwordDigest?: string;
}

export interface AuthSession {
  sessionId: string;
  userId: string;
  accessToken: string;
  signedInAt: string;
  expiresAt: string;
}

export interface SectorZone {
  id: string;
  code: string;
  name: string;
  status: 'Active' | 'Advisory' | 'Clear';
  primaryService: ServiceType;
  nearbyStations: string[];
  unitCodes: string[];
}

export interface ConsoleSettings {
  liveToasts: boolean;
  audioAlerts: boolean;
  density: TableDensity;
}

export interface ToastMessage {
  id: string;
  title: string;
  detail: string;
  tone: 'fire' | 'hospital' | 'warning' | 'coastguard' | 'police';
}
