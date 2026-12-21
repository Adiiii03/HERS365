// Platform types
export type Platform = 'web' | 'ios' | 'android';

// User types
export interface User {
  id: number;
  email: string;
  name: string;
  role: 'athlete' | 'parent' | 'coach' | 'admin';
  position?: string;
  state?: string;
  school?: string;
  gradYear?: number;
  token?: string;
}

export interface AthleteProfile {
  id: number;
  name: string;
  position: string;
  state: string;
  city: string;
  zipCode: string;
  g5Rating: number;
  nilPoints: number;
  xpPoints: number;
  level: number;
  archetype: string;
  gpa: string;
  collegeOffers: string[];
  verificationStatus: string;
  subscriptionTier: string;
  privacySetting: string;
  segment: string;
  skillTier: string;
  isRecreational: boolean;
  createdAt: Date;
}

// Coach types
export interface Coach {
  id: number;
  name: string;
  university: string;
  division: string;
  recruitingPositions: string[];
  recruitingStates: string[];
  verifiedStatus: boolean;
}

// Parent types
export interface Parent {
  id: number;
  email: string;
  name: string;
  phone?: string;
  createdAt: Date;
}

// Post types
export interface Post {
  id: number;
  playerId: number;
  content: string;
  mediaUrl?: string;
  mediaType?: string;
  category: string;
  moderationStatus: string;
  likes: number;
  comments: number;
  createdAt: Date;
}

// Message types
export interface Message {
  id: number;
  conversationId: number;
  senderId: number;
  receiverId: number;
  content: string;
  read: boolean;
  pending?: boolean;
  approved?: boolean;
  createdAt: Date;
}

// Notification types
export interface Notification {
  id: number;
  playerId: number;
  type: string;
  actorName: string;
  read: boolean;
  createdAt: Date;
}

// Event types
export interface Event {
  id: number;
  name: string;
  date: Date;
  location: string;
  registrationDeadline?: Date;
  participantCount: number;
}

// NIL Opportunity types
export interface NilOpportunity {
  id: number;
  brandName: string;
  requirements: string;
  deliverables: string;
  estimatedEarnings: number;
}

// Badge types
export interface Badge {
  id: number;
  name: string;
  description: string;
  icon: string;
  category: string;
}

// Game Stats types
export interface GameStats {
  id: number;
  playerId: number;
  gameId: number;
  passingAttempts?: number;
  passingCompletions?: number;
  passingYards?: number;
  passingTds?: number;
  interceptionsThrown?: number;
  longestPass?: number;
  rushingAttempts?: number;
  rushingYards?: number;
  rushingTds?: number;
  longestRun?: number;
  receptions?: number;
  receivingYards?: number;
  receivingTds?: number;
  longestReception?: number;
  flagPulls?: number;
  interceptionsCaught?: number;
  passBreakups?: number;
  defensiveTds?: number;
}

// Combine Stats types
export interface CombineStats {
  id: number;
  playerId: number;
  season: string;
  fortyDash?: string;
  shuttle?: string;
  vertical?: string;
  broadJump?: string;
  threeCone?: string;
}

// Payment types
export interface Payment {
  id: number;
  playerId: number;
  amount: number;
  currency: string;
  status: string;
  paymentMethod?: string;
  paymentType?: string;
  description?: string;
  parentName?: string;
  parentEmail?: string;
  createdAt: Date;
  paidAt?: Date;
}

// Coach Portal types
export interface PlayerSearchResult {
  id: number;
  name: string;
  position: string;
  state: string;
  city: string;
  school: string;
  gradYear: number;
  height: string;
  weight: number;
  gpa: number | null;
  breakoutScore: number | null;
  stars: number | null;
  rating?: number;
  segment?: string | null;
  verifiedCombine?: boolean;
  eventCohort?: string | null;
  archetype: string | null;
  stats: GameStats | null;
  combineStats: CombineStats | null;
  highlights: number;
  verified: boolean;
  offers: number;
  committed: boolean;
  nilPoints: number;
  avatarUrl?: string;
  profileImage?: string | null;
  highlightThumbnailUrl?: string | null;
}

export interface PlayerProfile {
  id: number;
  name: string;
  position: string;
  state: string;
  city: string;
  school: string;
  gradYear: number | null;
  height: string | null;
  weight: number | null;
  gpa: number | null;
  breakoutScore: number | null;
  stars: number | null;
  rating?: number;
  segment?: string | null;
  verifiedCombine?: boolean;
  eventCohort?: string | null;
  archetype: string | null;
  email: string;
  phone: string;
  parentContact: string;
  highlights: Highlight[];
  stats: GameStats | null;
  combineStats: CombineStats | null;
  academicProfile: AcademicProfile;
  offers: string[];
  committed: boolean;
  nilPoints: number;
}

export interface Highlight {
  id?: number;
  title: string;
  url: string;
  thumbnailUrl?: string | null;
  viewCount?: number;
  likeCount?: number;
  locked: boolean;
}

export interface AcademicProfile {
  gpa: number;
  act?: number;
  sat?: number;
  major: string;
}

export interface ScoutingBoardItem {
  id: number;
  athleteId: number;
  tier: 'top-target' | 'watching' | 'offered';
  notes?: string;
  createdAt: string;
  player?: PlayerSearchResult;
}

export interface CoachMessage {
  id: number;
  coachName: string;
  coachEmail: string;
  playerId: number;
  message: string;
  sentAt: string;
  read?: boolean;
}

export interface CoachAnalytics {
  boardCount: number;
  messagesSent: number;
  profileViews: number;
  topStates: { state: string; players: number; percentage: number }[];
  recentlyViewed: { id: number; name: string }[];
  searchQueries: number;
  playersContacted: number;
  offersExtended: number;
  commitsReceived: number;
}

export interface PlayerClip {
  id: number;
  playerId: number;
  name: string;
  position: string;
  school: string;
  state: string;
  gradYear: number;
  stars: number | null;
  rating?: number;
  breakoutScore: number | null;
  clipUrl: string;
  thumbnailUrl: string;
  title: string;
  views: number;
  likes: number;
  shares: number;
  measurements: {
    height: string;
    weight: string;
    fortyYard: string;
    vertical: string;
    broadJump: string;
  };
  stats: {
    receptions?: number;
    receivingYards?: number;
    receivingTouchdowns?: number;
    rushingYards?: number;
    rushingTouchdowns?: number;
    passingYards?: number;
    passingTouchdowns?: number;
  };
  verified: boolean;
  createdAt: string;
}

// API Response types
export interface ApiResponse<T> {
  data?: T;
  error?: string;
  message?: string;
}
