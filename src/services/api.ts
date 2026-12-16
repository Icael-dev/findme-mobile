import { ChatConversation, ChatMessage, Item, NotificationItem, UserProfile, UserSession } from "@/types";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Device from "expo-device";
import { Platform } from "react-native";

const HOST_IP = "10.31.126.186";

export const getApiBaseUrl = () => {
    const envUrl = process.env.EXPO_PUBLIC_API_URL;
    if (envUrl && envUrl.trim() !== "" && !envUrl.includes("localhost") && !envUrl.includes("127.0.0.1")) {
        return envUrl.trim().replace(/\/+$/, "");
    }

    if (Platform.OS === "web") {
        return "http://127.0.0.1:8000/api/v1";
    }

    return `http://${HOST_IP}:8000/api/v1`;
};

export const API_BASE_URL = getApiBaseUrl();
const TOKEN_KEY = "@findme_sanctum_token";

let memoryToken: string | null = null;
let onUnauthorizedCallback: (() => void) | null = null;

export const setOnUnauthorizedHandler = (cb: (() => void) | null) => {
    onUnauthorizedCallback = cb;
};

export const setAuthToken = async (token: string | null) => {
    memoryToken = token;
    if (token) {
        await AsyncStorage.setItem(TOKEN_KEY, token);
    } else {
        await AsyncStorage.removeItem(TOKEN_KEY);
    }
};

export const getAuthToken = async (): Promise<string | null> => {
    if (memoryToken) return memoryToken;
    memoryToken = await AsyncStorage.getItem(TOKEN_KEY);
    return memoryToken;
};

// --- Normalizers (Laravel snake_case -> Mobile camelCase) ---

export const mapUser = (raw: any): UserProfile => {
    if (!raw) {
        return {
            name: "Membre FindMe",
            avatar: "",
            location: "",
            isVerified: false,
        };
    }
    return {
        id: raw.id != null ? String(raw.id) : undefined,
        name: raw.name || "Membre FindMe",
        email: raw.email ?? undefined,
        phone: raw.phone ?? undefined,
        avatar: raw.avatar || "",
        location: raw.location || "",
        isVerified: Boolean(raw.is_verified ?? raw.isVerified ?? false),
    };
};

export const mapItem = (raw: any): Item => ({
    id: String(raw.id),
    userId: raw.user_id != null ? String(raw.user_id) : raw.user?.id != null ? String(raw.user.id) : undefined,
    title: raw.title || "",
    category: raw.category || "accessoires",
    type: raw.type || "perdu",
    location: raw.location || "",
    date: raw.date || "À l'instant",
    description: raw.description || "",
    image: raw.image || raw.image_url || "",
    user: mapUser(raw.user),
    secretQuestion: raw.secret_question ?? raw.secretQuestion ?? undefined,
    latitude: raw.latitude != null ? Number(raw.latitude) : null,
    longitude: raw.longitude != null ? Number(raw.longitude) : null,
    isApproximateLocation: Boolean(raw.is_approximate_location ?? false),
    distance_km: raw.distance_km != null ? Number(raw.distance_km) : null,
    createdAt: raw.created_at ?? null,
});

export const mapMessage = (raw: any): ChatMessage => ({
    id: String(raw.id),
    senderId: String(raw.sender_id ?? raw.senderId ?? ""),
    text: raw.text || "",
    timestamp: raw.timestamp || "À l'instant",
    isMe: Boolean(raw.is_me ?? raw.isMe ?? false),
    createdAt: raw.created_at ?? null,
});

export const mapConversation = (raw: any): ChatConversation => {
    const userName = raw.user_name || raw.other_user?.name || raw.userName || "Membre FindMe";
    const initials =
        raw.user_initials ||
        userName
            .split(" ")
            .filter(Boolean)
            .map((n: string) => n[0]?.toUpperCase() || "")
            .join("")
            .slice(0, 2) ||
        "FM";

    return {
        id: String(raw.id),
        itemId: raw.item_id != null ? String(raw.item_id) : raw.item?.id != null ? String(raw.item.id) : undefined,
        userName,
        userAvatar: raw.user_avatar ?? raw.other_user?.avatar ?? raw.userAvatar ?? "",
        userInitials: initials,
        lastMessage: raw.last_message || raw.lastMessage || "Discussion démarrée",
        time: raw.time || raw.updated_at || "À l'instant",
        unread: Boolean(raw.unread ?? false),
        itemTitle: raw.item_title || raw.item?.title || raw.itemTitle || "Objet",
        itemLocation: raw.item_location || raw.item?.location || raw.itemLocation || "",
        itemImage: raw.item_image || raw.item?.image_url || raw.itemImage || "",
        messages: Array.isArray(raw.messages) ? raw.messages.map(mapMessage) : [],
    };
};

export const mapNotification = (raw: any): NotificationItem => ({
    id: String(raw.id),
    title: raw.title || "",
    subtitle: raw.subtitle || "",
    time: raw.time || "À l'instant",
    read: Boolean(raw.read ?? false),
    type: raw.type || "system",
    period: raw.period === "today" ? "today" : "week",
    linkTo: raw.link_to ?? raw.linkTo ?? undefined,
});

const isLocalFileUri = (uri?: string): boolean => {
    if (!uri) return false;
    return (
        uri.startsWith("file://") ||
        uri.startsWith("content://") ||
        uri.startsWith("ph://") ||
        uri.startsWith("blob:") ||
        uri.startsWith("data:")
    );
};

const appendFileToFormData = async (formData: FormData, fieldName: string, uri: string, defaultName: string) => {
    const filename = uri.split("/").pop()?.split("?")[0] || defaultName;
    const ext = filename.split(".").pop()?.toLowerCase();
    const mimeType =
        ext === "png" ? "image/png" : ext === "pdf" ? "application/pdf" : ext === "webp" ? "image/webp" : "image/jpeg";

    if (Platform.OS === "web") {
        const blobRes = await fetch(uri);
        const blob = await blobRes.blob();
        formData.append(fieldName, blob, filename.includes(".") ? filename : defaultName);
    } else {
        formData.append(fieldName, {
            uri,
            name: filename.includes(".") ? filename : defaultName,
            type: mimeType,
        } as any);
    }
};

function sendFormDataNative(
    url: string,
    method: string,
    formData: FormData,
    headers: Record<string, string>,
    timeoutMs: number,
): Promise<{ status: number; ok: boolean; text: string }> {
    return new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open(method, url);
        xhr.timeout = timeoutMs;

        Object.entries(headers).forEach(([key, value]) => {
            if (key.toLowerCase() !== "content-type") {
                xhr.setRequestHeader(key, value);
            }
        });

        xhr.onload = () => {
            resolve({
                status: xhr.status,
                ok: xhr.status >= 200 && xhr.status < 300,
                text: xhr.responseText || "",
            });
        };

        xhr.onerror = () => {
            reject(new Error("Network request failed"));
        };

        xhr.ontimeout = () => {
            reject(new Error("Request aborted"));
        };

        xhr.send(formData as any);
    });
}

async function request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
    const method = options.method || "GET";
    const isFormData = typeof FormData !== "undefined" && options.body instanceof FormData;

    const token = await getAuthToken();

    const headers: Record<string, string> = {
        Accept: "application/json",
        "X-Device-Name": getDeviceDisplayName(),
        ...(!isFormData ? { "Content-Type": "application/json" } : {}),
        ...(options.headers as Record<string, string>),
    };

    if (token) {
        headers["Authorization"] = `Bearer ${token}`;
    }

    const controller = new AbortController();
    const timeoutMs = isFormData ? 25000 : 10000;
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

    try {
        const url = `${API_BASE_URL}${endpoint}`;
        let status = 200;
        let ok = true;
        let text = "";

        if (isFormData && Platform.OS !== "web") {
            clearTimeout(timeoutId);
            const xhrRes = await sendFormDataNative(url, method, options.body as FormData, headers, timeoutMs);
            status = xhrRes.status;
            ok = xhrRes.ok;
            text = xhrRes.text;
        } else {
            const response = await fetch(url, {
                ...options,
                headers,
                signal: controller.signal,
            });

            clearTimeout(timeoutId);
            status = response.status;
            ok = response.ok;
            text = await response.text();
        }

        let data: any = {};
        try {
            data = text ? JSON.parse(text) : {};
        } catch {
            data = { message: text };
        }

        if (!ok) {
            if (status === 401 && token && !endpoint.startsWith("/auth/login")) {
                await setAuthToken(null);
                onUnauthorizedCallback?.();
            }

            let errorMsg = data.message || data.error?.message || `Erreur serveur (HTTP ${status})`;
            if (data.errors && typeof data.errors === "object") {
                const firstFieldErrors = Object.values(data.errors)[0];
                if (Array.isArray(firstFieldErrors) && firstFieldErrors[0]) {
                    errorMsg = String(firstFieldErrors[0]);
                }
            }

            if (status !== 401) {
                console.warn(`[FindMe API] ${method} ${endpoint} (${status}):`, errorMsg);
            }
            throw new Error(errorMsg);
        }

        return data as T;
    } catch (error: any) {
        clearTimeout(timeoutId);
        const msg = String(error?.message || "");
        if (
            error?.name === "AbortError" ||
            msg.toLowerCase().includes("canceled") ||
            msg.toLowerCase().includes("aborted") ||
            msg.toLowerCase().includes("network request failed")
        ) {
            throw new Error(
                `Impossible de joindre le serveur (${API_BASE_URL}). Vérifiez que Laravel tourne avec --host=0.0.0.0, que le port 8000 est ouvert dans le pare-feu et que le téléphone est sur le même Wi-Fi.`,
            );
        }
        throw error;
    }
}

const getDeviceDisplayName = (): string => {
    if (Platform.OS === "web") {
        return "Navigateur Web";
    }
    const brand = Device.brand ? Device.brand.charAt(0).toUpperCase() + Device.brand.slice(1) : "";
    const model = Device.modelName || Device.deviceName || "Smartphone";
    const os = Device.osName || (Platform.OS === "ios" ? "iOS" : "Android");
    const osVer = Device.osVersion ? ` ${Device.osVersion}` : "";
    const label = model.toLowerCase().startsWith(brand.toLowerCase()) ? model : `${brand} ${model}`.trim();
    return `${label} (${os}${osVer})`;
};

export const api = {
    auth: {
        register: async (payload: { name: string; email: string; password: string; location?: string }) => {
            const res = await request<{
                success: boolean;
                data: { user: any; token: string };
            }>("/auth/register", {
                method: "POST",
                body: JSON.stringify({
                    name: payload.name,
                    email: payload.email,
                    password: payload.password,
                    location: payload.location || "Localisation non définie",
                    device_name: getDeviceDisplayName(),
                }),
            });
            if (res.data.token) {
                await setAuthToken(res.data.token);
            }
            return { user: mapUser(res.data.user), token: res.data.token };
        },

        login: async (payload: { email: string; password: string }) => {
            const res = await request<{
                success: boolean;
                data: { user: any; token: string };
            }>("/auth/login", {
                method: "POST",
                body: JSON.stringify({
                    email: payload.email,
                    password: payload.password,
                    device_name: getDeviceDisplayName(),
                }),
            });
            if (res.data.token) {
                await setAuthToken(res.data.token);
            }
            return { user: mapUser(res.data.user), token: res.data.token };
        },

        googleLogin: async (payload: { email: string; name?: string; avatar?: string; google_id?: string }) => {
            const res = await request<{
                success: boolean;
                data: { user: any; token: string };
            }>("/auth/google", {
                method: "POST",
                body: JSON.stringify(payload),
            });
            if (res.data.token) {
                await setAuthToken(res.data.token);
            }
            return { user: mapUser(res.data.user), token: res.data.token };
        },

        forgotPassword: async (email: string) => {
            return request<{ success: boolean; message: string }>("/auth/forgot-password", {
                method: "POST",
                body: JSON.stringify({ email }),
            });
        },

        me: async (): Promise<UserProfile> => {
            const res = await request<{ success: boolean; data: any }>("/auth/me");
            return mapUser(res.data);
        },

        updateProfile: async (payload: {
            name?: string;
            email?: string;
            phone?: string;
            location?: string;
            avatarUri?: string;
        }): Promise<UserProfile> => {
            if (isLocalFileUri(payload.avatarUri)) {
                const formData = new FormData();
                if (payload.name !== undefined) formData.append("name", payload.name);
                if (payload.email !== undefined) formData.append("email", payload.email);
                if (payload.phone !== undefined) formData.append("phone", payload.phone);
                if (payload.location !== undefined) formData.append("location", payload.location);
                await appendFileToFormData(formData, "avatar", payload.avatarUri!, "avatar.jpg");

                const res = await request<{ success: boolean; data: any }>("/auth/me", {
                    method: "POST",
                    body: formData,
                });
                return mapUser(res.data);
            }

            const res = await request<{ success: boolean; data: any }>("/auth/me", {
                method: "PATCH",
                body: JSON.stringify({
                    ...(payload.name !== undefined ? { name: payload.name } : {}),
                    ...(payload.email !== undefined ? { email: payload.email } : {}),
                    ...(payload.phone !== undefined ? { phone: payload.phone } : {}),
                    ...(payload.location !== undefined ? { location: payload.location } : {}),
                }),
            });
            return mapUser(res.data);
        },

        changePassword: async (payload: {
            current_password: string;
            new_password: string;
            new_password_confirmation: string;
        }) => {
            return request<{ success: boolean; message: string }>("/auth/password", {
                method: "POST",
                body: JSON.stringify(payload),
            });
        },

        getSessions: async (): Promise<UserSession[]> => {
            const res = await request<{ success: boolean; data: UserSession[] }>("/auth/sessions");
            return Array.isArray(res.data) ? res.data : [];
        },

        revokeSession: async (sessionId: string) => {
            return request<{ success: boolean; message: string }>(`/auth/sessions/${sessionId}`, {
                method: "DELETE",
            });
        },

        revokeOtherSessions: async () => {
            return request<{ success: boolean; message: string }>("/auth/sessions/revoke-others", {
                method: "POST",
            });
        },

        logout: async () => {
            try {
                await request<{ success: boolean }>("/auth/logout", { method: "POST" });
            } catch {
                // Toujours purger le token local même si le serveur est injoignable
            } finally {
                await setAuthToken(null);
            }
        },
    },

    user: {
        registerPushToken: async (expoPushToken: string) => {
            return request<{ success: boolean; message: string }>("/user/push-token", {
                method: "POST",
                body: JSON.stringify({ expo_push_token: expoPushToken }),
            });
        },

        removePushToken: async () => {
            return request<{ success: boolean; message: string }>("/user/push-token", {
                method: "DELETE",
            });
        },

        getIdentityVerification: async () => {
            const res = await request<{
                success: boolean;
                data: {
                    is_verified: boolean;
                    verification: { status: string; rejection_reason?: string | null; created_at?: string } | null;
                };
            }>("/user/identity-verification");
            return res.data;
        },

        submitIdentityVerification: async (payload: {
            documentUri: string;
            documentBackUri?: string | null;
            selfieUri: string;
            documentType?: "cni" | "passport";
        }) => {
            const formData = new FormData();
            await appendFileToFormData(formData, "document", payload.documentUri, "document_front.jpg");
            if (payload.documentBackUri) {
                await appendFileToFormData(formData, "document_back", payload.documentBackUri, "document_back.jpg");
            }
            await appendFileToFormData(formData, "selfie", payload.selfieUri, "selfie.jpg");
            formData.append("document_type", payload.documentType || "cni");

            const res = await request<{
                success: boolean;
                message: string;
                data: { status: string; is_verified: boolean };
            }>("/user/identity-verification", {
                method: "POST",
                body: formData,
            });
            return res;
        },

        deleteAccount: async (password: string) => {
            const res = await request<{ success: boolean; message: string }>("/user/account", {
                method: "DELETE",
                body: JSON.stringify({ password }),
            });
            await setAuthToken(null);
            return res;
        },
    },

    categories: {
        getAll: async () => {
            const res = await request<{
                success: boolean;
                data: Array<{ id: number; name: string; slug: string; icon: string }>;
            }>("/categories");
            return res.data;
        },

        create: async (name: string, icon?: string) => {
            const res = await request<{
                success: boolean;
                data: { id: number; name: string; slug: string; icon: string };
            }>("/categories", {
                method: "POST",
                body: JSON.stringify({ name, icon: icon || "grid-outline" }),
            });
            return res.data;
        },
    },

    items: {
        getAll: async (params?: {
            category?: string;
            type?: string;
            q?: string;
            lat?: string;
            lng?: string;
            radius?: string;
        }): Promise<Item[]> => {
            const query = new URLSearchParams();
            if (params?.category && params.category !== "all") query.append("category", params.category);
            if (params?.type && params.type !== "all") query.append("type", params.type);
            if (params?.q) query.append("q", params.q);
            if (params?.lat) query.append("lat", params.lat);
            if (params?.lng) query.append("lng", params.lng);
            if (params?.radius) query.append("radius", params.radius);

            const url = `/items${query.toString() ? "?" + query.toString() : ""}`;
            const res = await request<{ data: any[] }>(url);
            return Array.isArray(res.data) ? res.data.map(mapItem) : [];
        },

        getOne: async (id: string): Promise<Item> => {
            const res = await request<{ data: any }>(`/items/${id}`);
            return mapItem(res.data);
        },

        create: async (payload: {
            title: string;
            category: string;
            type: string;
            location: string;
            latitude?: number;
            longitude?: number;
            description: string;
            image_url?: string;
            secret_question?: string;
        }): Promise<Item> => {
            if (isLocalFileUri(payload.image_url)) {
                const formData = new FormData();
                formData.append("title", payload.title);
                formData.append("category", payload.category);
                formData.append("type", payload.type);
                formData.append("location", payload.location);
                formData.append("description", payload.description);
                if (payload.secret_question) formData.append("secret_question", payload.secret_question);
                if (payload.latitude != null) formData.append("latitude", String(payload.latitude));
                if (payload.longitude != null) formData.append("longitude", String(payload.longitude));
                await appendFileToFormData(formData, "image", payload.image_url!, "item.jpg");

                const res = await request<{ success: boolean; data: any }>("/items", {
                    method: "POST",
                    body: formData,
                });
                return mapItem(res.data);
            }

            const res = await request<{ success: boolean; data: any }>("/items", {
                method: "POST",
                body: JSON.stringify(payload),
            });
            return mapItem(res.data);
        },

        resolve: async (id: string): Promise<Item> => {
            const res = await request<{ success: boolean; data: any }>(`/items/${id}/resolve`, {
                method: "POST",
            });
            return mapItem(res.data);
        },

        delete: async (id: string): Promise<void> => {
            await request<{ success: boolean }>(`/items/${id}`, {
                method: "DELETE",
            });
        },
    },

    conversations: {
        getAll: async (): Promise<ChatConversation[]> => {
            const res = await request<{ data: any[] }>("/conversations");
            return Array.isArray(res.data) ? res.data.map(mapConversation) : [];
        },

        getOne: async (id: string): Promise<ChatConversation> => {
            const res = await request<{ success: boolean; data: any }>(`/conversations/${id}`);
            return mapConversation(res.data);
        },

        create: async (itemId: string): Promise<ChatConversation> => {
            const res = await request<{ success: boolean; data: any }>("/conversations", {
                method: "POST",
                body: JSON.stringify({ item_id: itemId }),
            });
            return mapConversation(res.data);
        },

        sendMessage: async (conversationId: string, text: string): Promise<ChatMessage> => {
            const res = await request<{ success: boolean; data: any }>(`/conversations/${conversationId}/messages`, {
                method: "POST",
                body: JSON.stringify({ text }),
            });
            return mapMessage(res.data);
        },

        markRead: async (conversationId: string) => {
            return request<{ success: boolean }>(`/conversations/${conversationId}/read`, {
                method: "POST",
            });
        },
    },

    notifications: {
        getAll: async (): Promise<NotificationItem[]> => {
            const res = await request<{ data: any[] }>("/notifications");
            return Array.isArray(res.data) ? res.data.map(mapNotification) : [];
        },

        markRead: async (id: string) => {
            return request<{ success: boolean }>(`/notifications/${id}/read`, {
                method: "POST",
            });
        },

        markAllRead: async () => {
            return request<{ success: boolean }>("/notifications/mark-read", {
                method: "POST",
            });
        },
    },
};
