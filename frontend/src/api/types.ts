import type { components } from "./schema";

export type Schema = components["schemas"];

export type UserResponse = Schema["UserResponse"];
export type AuthTokenResponse = Schema["AuthTokenResponse"];
export type RegisterRequest = Schema["RegisterRequest"];
export type LoginRequest = Schema["LoginRequest"];
export type UserProfileUpdateRequest = Schema["UserProfileUpdateRequest"];
export type MessageResponse = Schema["MessageResponse"];

export type PlatformType = Schema["PlatformType"];
export type SyncStatus = Schema["SyncStatus"];
export type ConnectPlatformsRequest = Schema["ConnectPlatformsRequest"];
export type PlatformConnectionResponse = Schema["PlatformConnectionResponse"];
export type SyncStatusResponse = Schema["SyncStatusResponse"];
export type SyncTriggerResponse = Schema["SyncTriggerResponse"];
export type PlatformSummaryResponse = Schema["PlatformSummaryResponse"];
export type LeetCodeDetailResponse = Schema["LeetCodeDetailResponse"];
export type CodeforcesDetailResponse = Schema["CodeforcesDetailResponse"];
export type CodeChefDetailResponse = Schema["CodeChefDetailResponse"];
export type HackerRankDetailResponse = Schema["HackerRankDetailResponse"];
export type GitHubDetailResponse = Schema["GitHubDetailResponse"];

export type AiEvaluationResponse = Schema["AiEvaluationResponse"];
export type AiHistoryPoint = Schema["AiHistoryPoint"];
export type CompanyBenchmarkResponse = Schema["CompanyBenchmarkResponse"];
export type CompanyMatchResponse = Schema["CompanyMatchResponse"];
export type InterviewQuestionItem = Schema["InterviewQuestionItem"];
export type InterviewEvalResponse = Schema["InterviewEvalResponse"];

export type CsTopicsOverviewResponse = Schema["CsTopicsOverviewResponse"];
export type CsTopicResponse = Schema["CsTopicResponse"];
export type CsTopicStatus = Schema["CsTopicStatus"];
export type AptitudeStatsResponse = Schema["AptitudeStatsResponse"];
export type AptitudeCategory = Schema["AptitudeCategory"];
export type RevisionDueResponse = Schema["RevisionDueResponse"];
export type RevisionItemResponse = Schema["RevisionItemResponse"];
export type RevisionPerformance = Schema["RevisionPerformance"];

export type BillingStatusResponse = Schema["BillingStatusResponse"];
export type RechargePlanResponse = Schema["RechargePlanResponse"];
export type PaymentOrderResponse = Schema["PaymentOrderResponse"];
export type CreateOrderResponse = Schema["CreateOrderResponse"];
export type VerifyPaymentRequest = Schema["VerifyPaymentRequest"];
