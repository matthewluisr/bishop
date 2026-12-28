/**
 * The contract between the interface and whatever sits behind it.
 * `http.ts` implements it against the Bishop server; `mock/` implements it in the browser for demos.
 * The interface only hides what a person may not do. The server enforces it.
 */
import type { CategoryId, Lang, ServiceId, Text } from '../data/services'

export type Permission = 'manage-users' | 'review-requests' | 'view-activity'
export interface Role { id: string; name: string; description: string; services: ServiceId[]; permissions: Permission[] }
/** A service given to one person. `expiresOn` is the last day it works (YYYY-MM-DD), or null for no end. */
export interface ExtraService { serviceId: ServiceId; expiresOn: string | null }
export interface User {
  id: string; username: string; displayName: string; status: 'active' | 'disabled'
  /** From the company directory, refreshed at each sign-in. */
  department: string | null
  roleIds: string[]; extraServices: ExtraService[]
  createdAt: string; lastSignInAt: string | null
}
/** The signed-in person, with roles, extra access and switches already worked out. */
export interface Me extends User {
  roleNames: string[]; permissions: Permission[]; requests: AccessRequest[]
  /** Signing in by face. `blocked` is for people who manage users, and null means nobody can here. */
  face: 'on' | 'off' | 'blocked' | null
  services: ServiceId[]
  /** Services switched on for the organisation, whether or not this person may use them. */
  available: ServiceId[]
  termsAccepted: boolean; sessionEndsAt: string
  /** What they've been shown once, such as the offer of a tour, on any computer. The keys are up to the pages: `tour`, `news:…` and `service:…`, see `features/tour/Offer.tsx`. */
  seen: string[]
}
export type UserDraft = Pick<User, 'username' | 'displayName' | 'status' | 'roleIds' | 'extraServices'> & { id?: string }
/** A documentation page written here. A language nobody wrote is empty, and its readers see the other one. */
export interface DocPage { id: string; /** The service it's about, or null for a general page. */ serviceId: ServiceId | null; title: Text; body: Text; version: number; updatedAt: string; updatedBy: string | null }
/** `version` is the one the person started from, so a change by someone else in the meantime is never overwritten. */
export type DocDraft = Pick<DocPage, 'serviceId' | 'title' | 'body'> & { id?: string; version?: number }
export type RoleDraft = Omit<Role, 'id'> & { id?: string }
export interface AccessRequest {
  id: string; userId: string; userName: string; /** Where the person works and what they have now, for whoever decides. */ department: string | null; roleNames: string[]; serviceId: ServiceId; reason: string; createdAt: string
  status: 'pending' | 'approved' | 'declined'; decidedBy: string | null; decidedAt: string | null; note: string; expiresOn: string | null
}
export interface Decision { approve: boolean; note: string; expiresOn: string | null }

export type Outcome = 'success' | 'partial' | 'rejected' | 'failed'
export type Action =
  | 'run' | 'batch' | 'pairs' | 'revealId' | 'signIn' | 'signOut' | 'faceSignIn' | 'faceOn' | 'faceOff' | 'acceptTerms' | 'requestAccess' | 'approveAccess' | 'declineAccess' | 'reopenRequest'
  | 'enrolUser' | 'updateUser' | 'removeAccess' | 'createRole' | 'updateRole' | 'deleteRole' | 'switchOn' | 'switchOff' | 'assistantOn' | 'assistantOff' | 'addDoc' | 'updateDoc' | 'deleteDoc' | 'enrolPerson' | 'updatePerson' | 'deletePerson'
  | 'addModel' | 'stageModel' | 'downloadModel'
export type Area = CategoryId | 'account' | 'admin'
export interface ActivityRecord {
  id: string; at: string; username: string; displayName: string | null; roles: string[]
  area: Area; action: Action; serviceId: ServiceId | null; subject: string | null
  outcome: Outcome; code: ErrorCode | 'ok' | 'partial'; seconds: number
}

/** One of the person's own checks, without what it found: results are never kept. */
export type RecentCheck = Pick<ActivityRecord, 'id' | 'at' | 'action' | 'serviceId' | 'subject' | 'outcome'> & { serviceId: ServiceId }
export interface Page<T> { items: T[]; total: number; page: number; pageSize: number }
export interface UserQuery { search?: string; department?: string; roleId?: string; status?: string; page?: number; descending?: boolean }
/** `down` when the last checks failed, or the engine says so itself (then `at` is null). `slow` when they take much longer than they usually do, in seconds. */
export interface ServiceStatus { state: 'down' | 'slow'; at: string | null; seconds?: number; usual?: number }
/** Only the services with a problem right now. */
export type Statuses = Partial<Record<ServiceId, ServiceStatus>>
/** `failed` is an engine that didn't answer. `rejected` is a file it couldn't use, such as a photo without a face. */
export interface Tally { n: number; people: number; failed: number; rejected: number }
export interface UsageQuery { days: number; service?: ServiceId; /** Empty for people whose department isn't known. */ department?: string }
/** `services` covers all of them whatever `service` says, and `departments` likewise. `before` counts the same number of days before these. */
export interface Usage extends Tally {
  before: number; first: string; last: string; recordsSince: string | null; days: { day: string; n: number }[]
  services: (Tally & { serviceId: ServiceId; /** What one check typically takes. */ seconds: number | null })[]; departments: (Tally & { department: string })[]
}
/** One role someone has, or one service on top of it. `permissions` are the role's own. */
export interface Grant {
  userId: string; displayName: string; username: string; department: string | null; roleId: string | null; roleName: string | null; serviceId: ServiceId | null
  since: string; expiresOn: string | null; lastUsed: string | null; services: { serviceId: ServiceId; lastUsed: string | null }[]; permissions: Permission[]
}
/** The log can't say what happened before `recordsSince`. */
export interface AccessReview { recordsSince: string | null; items: Grant[] }
export interface ActivityQuery { search?: string; area?: string; outcome?: string; from?: string; to?: string; page?: number; pageSize?: number; /** Only what comes after this entry in the list, so going through all of it isn't thrown off by new ones. */ after?: string }

export const errorCodes = [
  'badCredentials', 'notSetUp', 'accountDisabled', 'tooManyAttempts', 'signedOut', 'forbidden', 'serviceOff', 'usernameTaken', 'roleNameTaken', 'lastAdmin', 'ownRequest', 'alreadyDecided', 'docChanged', 'personExists', 'faceNotRecognized', 'faceNeedsPassword', 'notLive', 'noStorage',
  'noFace', 'noFacePair', 'noFaceA', 'noFaceB', 'noSignature', 'noArea', 'invalidFile', 'invalidText', 'tooLarge', 'unavailable', 'cancelled',
] as const
export type ErrorCode = (typeof errorCodes)[number]
export class ApiError extends Error { constructor(public code: ErrorCode) { super(code) } }

export interface Sample { kind: 'photo' | 'audio' | 'document' | 'signature' | 'media'; name: string; url: string; size: number; type: string; isSample?: boolean; /** Drawn, to show how a check works. It gets a ready answer from `examples.ts` and never leaves the computer. */ example?: boolean; /** Cropped or sharpened first, so checks that judge the original photo would be misled. */ edited?: boolean }
/** Position on an image, as fractions of its width and height. */
export interface Box { x: number; y: number; w: number; h: number }
export interface Options { engine?: string; category?: string; sampleRate?: number; speaker?: string; box?: Box; calibrations?: string[]; model?: string; pipeline?: string; questions?: Question[] }
/** `options` holds the answers to choose from, and is empty unless it's a choice. */
export interface Question { kind: 'yesNo' | 'choice' | 'rating'; text: string; options: string[] }
/** How likely the model thinks each answer is, or its number for a rating. Neither if it can't answer. */
export interface Answered { kind: Question['kind']; question: string; chances: { name: string; value: number }[]; rating: number | null }
/** Measured, or `asked`: a question to the decision model, where yes means that the photo is good. */
export interface QualityCheck { key: 'resolution' | 'sharpness' | 'brightness' | 'asked'; pass: boolean; detail: string; asked?: Answered }
export interface RunInput { a?: Sample; b?: Sample; text?: string; options?: Options }
export type Verdict = 'match' | 'noMatch' | 'inconclusive' | 'real' | 'spoof' | 'notExplicit' | 'explicit' | 'authentic' | 'manipulated'
export type PartKey = 'live' | 'copy' | 'mask' | 'faceSwap' | 'aiGenerated' | 'combined' | 'genuine' | 'altered'
/** The number itself stays locked until someone asks to see it, so every view is recorded. */
export interface SealedId { ending: string; sealed: string }
export interface Candidate { ref: string; score: number; photo: string | null; name?: string; nationalId?: SealedId; description?: string; tags?: string[] }
export interface LivenessRow { calibration: string; score: number; probability: number; quality: number }
export type RunResult =
  | { kind: 'verdict'; verdict: Verdict; score: number | null; thresholds?: { match: number; unclear: number }; parts: { key: PartKey; value: number }[] }
  | { kind: 'score'; score: number; probability: number | null }
  | { kind: 'face'; url: string; points: { x: number; y: number }[] }
  | { kind: 'candidates'; items: Candidate[] }
  | { kind: 'image'; url: string; width: number; height: number }
  | { kind: 'liveness'; rows: LivenessRow[]; width: number; height: number }
  | { kind: 'attributes'; items: { key: string; value: string; confidence: number }[] }
  /** `face` is the cut-out that was judged. `note` says what couldn't be done: no face found, the face couldn't be looked for, the decision model didn't answer, or neither of the two did. */
  | { kind: 'quality'; checks: QualityCheck[]; face?: string; note?: 'noFace' | 'noFind' | 'noModel' | 'noEngine' }
  | { kind: 'media'; media: 'image' | 'audio' | 'video'; url: string; extension: string }
  | { kind: 'text'; text: string }
  | { kind: 'answers'; items: Answered[] }
  /** Values exactly as the engine gave them, ready to copy. `secret` is null when the server won't show it. */
  | { kind: 'signed'; signature: string; signKey: string; secret: string | null; timestamp: string; expires: string }
export type RunEvent =
  /** The Quality check has two parts, `finding` the face and `judging` it. */
  | { type: 'progress'; step: 'uploading' | 'analysing' | 'slow' | 'finding' | 'judging' }
  | { type: 'done'; result: RunResult; at: string; /** Made up, for an example. */ example?: boolean }
  | { type: 'failed'; code: ErrorCode }
export type ItemEvent = { index: number } & ({ status: 'working' } | { status: 'done'; result: RunResult } | { status: 'failed'; code: ErrorCode })
/** One comparison, or (with `b` missing) an image that couldn't be used. */
export type PairEvent = { a: number; b: number; score: number } | { a: number; code: ErrorCode }

export interface Person { ref: string; description: string; tags: string[]; photos: { id: string; url: string }[]; createdAt: string | null }
export type PhotoEvent = { index: number } & ({ status: 'working' } | { status: 'done' } | { status: 'failed'; code: ErrorCode })

/** Only one version of a model is `live`. */
export type Stage = 'new' | 'testing' | 'live' | 'retired'
/** `versions` is null when they couldn't be read. */
export interface Model { name: string; description: string; versions: number | null; live: string | null }
/** `moves` are the stages it can go to now. `asked` is the last request to put it in use, if it isn't yet: the registry doesn't say if that was refused. */
export interface ModelVersion { version: string; stage: Stage; note: string; moves: Stage[]; asked: { by: string; at: string } | null }
export interface Versions { needsApproval: boolean; items: ModelVersion[] }
export type UploadEvent = { type: 'sent'; sent: number; total: number } | { type: 'saving' } | { type: 'done'; version: string }

/** On how many computers it's on, whether this is one of them, and how many days it works after a sign-in with a password. */
export interface FaceState { computers: number; here: boolean; days: number }

/** What the assistant wants done on the page. The page checks it before it does anything: see `features/assistant/hands.ts`. */
export interface ToolCall { id: string; name: string; input: Record<string, unknown> }
/** Where someone was when they asked. Only what kind of page it is and which parts it has, never what's in them. */
export interface Where { page: string; /** The service that the documentation is open at. */ reading?: string; places: string[]; mode: 'light' | 'dark'; still: boolean }
/** Whether super administrators have the assistant on for everyone, and whether there's a language model that can answer. */
export interface AssistantSwitch { on: boolean; model: 'none' | 'ready' | 'away'; changedAt: string | null; changedBy: string | null }
/** One step in a conversation with the assistant. What came of a call goes back as a `tool` turn. */
export type Turn = { role: 'user'; text: string; where: Where } | { role: 'assistant'; text: string; calls: ToolCall[] } | { role: 'tool'; id: string; text: string }
export type TalkEvent = { type: 'text'; text: string } | ({ type: 'call' } & ToolCall)

export interface BishopApi {
  signIn(username: string, password: string): Promise<Me>
  /** Whether someone turned on signing in by face on this computer. */
  faceReady(): Promise<boolean>
  signInByFace(photo: Sample): Promise<Me>
  faceState(): Promise<FaceState>
  /** Turns it on for this computer, with a new photo. Takes the person's password again. */
  faceOn(photo: Sample, password: string): Promise<void>
  /** On every computer. The keys are deleted, so no photo can be opened again. */
  faceOff(): Promise<void>
  signOut(): Promise<void>
  me(): Promise<Me | null>
  acceptTerms(): Promise<Me>
  /** Adds to what they've been shown. */
  markSeen(what: string[]): Promise<void>

  run(serviceId: ServiceId, input: RunInput, signal: AbortSignal): AsyncGenerator<RunEvent>
  runBatch(serviceId: ServiceId, samples: Sample[], options: Options, signal: AbortSignal): AsyncGenerator<ItemEvent>
  runPairs(samples: Sample[], options: Options, signal: AbortSignal): AsyncGenerator<PairEvent>
  /** Browser tools do their own work, then report it so the activity log stays complete. */
  logLocal(serviceId: ServiceId, code: 'ok' | ErrorCode, seconds: number): Promise<void>
  revealId(serviceId: ServiceId, ref: string, sealed: string): Promise<string>
  listSpeakers(): Promise<{ id: string; name: string }[]>

  listPeople(q: { search?: string; page?: number }): Promise<Page<Person>>
  enrolPerson(p: { ref: string; description: string; tags: string[] }, photos: Sample[]): AsyncGenerator<PhotoEvent>
  addPhotos(ref: string, photos: Sample[]): AsyncGenerator<PhotoEvent>
  updatePerson(ref: string, p: { description: string; tags: string[] }): Promise<void>
  removePhoto(ref: string, photoId: string): Promise<void>
  deletePerson(ref: string): Promise<void>

  listModels(q: { search?: string; page?: number }): Promise<Page<Model>>
  listVersions(model: string): Promise<Versions>
  /** Model files are too big for one request, so they go up in pieces. */
  addVersion(d: { model: string; note: string }, files: File[], signal: AbortSignal): AsyncGenerator<UploadEvent>
  /** `reason` is for whoever approves it, and only needed then. */
  setStage(model: string, version: string, stage: Stage, reason: string): Promise<void>
  /** Gets the files ready, which can take minutes, then gives the address of the ZIP. */
  versionUrl(model: string, version: string): Promise<string>

  /** The last five checks the signed-in person ran. */
  recentChecks(): Promise<RecentCheck[]>
  /** The services they use most, at most four, out of the ones they can open now. Only the last 90 days count. */
  mostUsed(): Promise<ServiceId[]>

  requestAccess(serviceId: ServiceId, reason: string): Promise<void>
  listRequests(): Promise<AccessRequest[]>
  decideRequest(id: string, d: Decision): Promise<void>
  /** Puts a request back in the queue. Only for whoever decided it, within ten minutes. */
  undoDecision(id: string): Promise<void>

  listUsers(q: UserQuery): Promise<Page<User>>
  listDepartments(): Promise<string[]>
  saveUser(draft: UserDraft): Promise<User>
  listRoles(): Promise<(Role & { members: number })[]>
  saveRole(draft: RoleDraft): Promise<Role>
  deleteRole(id: string): Promise<void>
  setServiceOn(serviceId: ServiceId, on: boolean): Promise<void>
  /** Everyone can read these. Only people who manage users can change them. */
  listDocs(): Promise<DocPage[]>
  saveDoc(draft: DocDraft): Promise<DocPage>
  deleteDoc(id: string): Promise<void>
  listActivity(q: ActivityQuery): Promise<Page<ActivityRecord>>
  usage(q: UsageQuery): Promise<Usage>
  /** For everyone signed in. */
  status(): Promise<Statuses>
  /** For super administrators only. The server checks that. */
  assistantSwitch(): Promise<AssistantSwitch>
  setAssistantOn(on: boolean): Promise<void>
  /** Whether the assistant is on and can answer now. When it can't, there's no button for it. After an answer that failed, the page asks the server to look `again`. */
  assistantReady(again?: boolean): Promise<boolean>
  /** The assistant's next step, word by word. The conversation is only in this tab: the server gets it with every question and keeps nothing. */
  talk(lang: Lang, turns: Turn[], signal: AbortSignal): AsyncGenerator<TalkEvent>
  reviewAccess(): Promise<AccessReview>
  /** All or none. Leaves out roles that let someone manage Bishop, and anything already gone. Returns how many were removed. */
  removeAccess(items: Pick<Grant, 'userId' | 'roleId' | 'serviceId'>[]): Promise<number>
}
