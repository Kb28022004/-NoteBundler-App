import { useEffect, useRef } from 'react';
import { useAlert } from '../context/AlertContext';

const useApiFeedback = (isSuccess, data, isError, error, onSuccess, successMessage) => {
    const { showAlert } = useAlert();
    const onSuccessRef = useRef(onSuccess);

    // Update ref when callback changes
    useEffect(() => {
        onSuccessRef.current = onSuccess;
    }, [onSuccess]);

    useEffect(() => {
        if (isSuccess && data) {
            const message = successMessage || data?.message || "Success";
            // showAlert("Success", message, "success");
            if (onSuccessRef.current) {
                onSuccessRef.current(data);
            }
        }
    }, [isSuccess, data]); // Removed onSuccess from dependencies

    useEffect(() => {
        if (isError) {
            // Prefer structured backend validation messages when available
            let message = error?.data?.message || error?.error || "Something went wrong";

            // If backend provided fieldErrors map, prefer those (join all messages)
            if (error?.data?.fieldErrors && typeof error.data.fieldErrors === 'object') {
                try {
                    const vals = Object.values(error.data.fieldErrors).flat();
                    if (vals.length) message = vals.join('; ');
                } catch (e) {
                    // fallback to generic
                }
            } else if (Array.isArray(error?.data?.errors) && error.data.errors.length) {
                // fallback to errors array
                message = error.data.errors.join('; ');
            }

            showAlert("Error", message, "error");
        }
    }, [isError, error]);
};

export default useApiFeedback;
