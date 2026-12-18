const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

// request ke api
export async function apiRequest(path, options = {}) {
    // cek body form data
    const isFormData = options.body instanceof FormData;
    const response = await fetch(`${API_BASE_URL}${path}`, {
        ...options,
        credentials: "include",
        headers: {
        ...(options.body && !isFormData
            ? { "Content-Type": "application/json" }
            : {}),
        ...options.headers,
        },
    });

    const result = await response.json().catch(() => null);

    if (!response.ok || result?.success === false) {
        throw new Error(result?.message || `Request gagal (${response.status})`);
    }

    return result?.data ?? result;
}

// ambil file foto sebagai blob
export async function apiRequestBlob(path) {
    const response = await fetch(`${API_BASE_URL}${path}`, {
        credentials: "include",
    });

    if (!response.ok) {
        const result = await response.json().catch(() => null);
        throw new Error(result?.message || `Request gagal (${response.status})`);
    }

    return response.blob();
}