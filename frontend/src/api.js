const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

export async function apiRequest(path, options = {}) {
    const response = await fetch(`${API_BASE_URL}${path}`, {
        ...options,
        credentials: "include",
        headers: {
        ...(options.body ? { "Content-Type": "application/json" } : {}),
        ...options.headers,
        },
    });

    const result = await response.json().catch(() => null);

    if (!response.ok || result?.success === false) {
        throw new Error(result?.message || `Request gagal (${response.status})`);
    }

    return result?.data ?? result;
}