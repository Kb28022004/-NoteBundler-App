import React, { useState, useRef, useEffect } from 'react';
import { View, StyleSheet, TextInput, Keyboard, TouchableOpacity } from 'react-native';

import useTheme from '../hooks/useTheme';

const OtpInput = ({ length = 6, value, onChange, error, onComplete }) => {
    const inputRefs = useRef([]);

    const handleChange = (text, index) => {
        if (!/^\d*$/.test(text)) return;

        const otpArray = (value || '').split('');
        otpArray[index] = text;
        const newOtp = otpArray.join('');
        onChange(newOtp);

        if (text) {
            if (index < length - 1) {
                inputRefs.current[index + 1]?.focus();
            } else {
                // Last box filled — if all boxes have digits, trigger onComplete
                const filled = (newOtp || '').split('').every(ch => /\d/.test(ch));
                if (filled && typeof onComplete === 'function') {
                    // give parent a tick to process onChange first
                    setTimeout(() => onComplete(newOtp), 0);
                }
            }
        }
    };

    const handleKeyPress = (e, index) => {
        if (e.nativeEvent.key === 'Backspace') {
            if (!value[index] && index > 0) {
                inputRefs.current[index - 1]?.focus();

                const otpArray = (value || '').split('');
                otpArray[index - 1] = '';
                onChange(otpArray.join(''));
            }
        }
    };

    const themeCtx = useTheme();
    const theme = themeCtx?.theme ?? require('../theme/Theme').darkTheme;
    const styles = React.useMemo(() => createStyles(theme), [theme]);

    return (
        <View style={styles.container}>
            {Array(length).fill(0).map((_, index) => (
                <TextInput
                    key={index}
                    ref={(ref) => (inputRefs.current[index] = ref)}
                    style={[
                        styles.input,
                        error ? styles.inputError : (value[index] ? styles.inputFilled : null),
                    ]}
                    maxLength={1}
                    keyboardType="number-pad"
                    value={value[index] || ''}
                    onChangeText={(text) => handleChange(text, index)}
                    onKeyPress={(e) => handleKeyPress(e, index)}
                    placeholder="-"
                    placeholderTextColor="#4a5568"
                />
            ))}
        </View>
    );
};


const createStyles = (theme) => StyleSheet.create({
    container: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        gap: 12,
        marginBottom: 20,
        width: '100%',
    },
    input: {
        flex: 1,
        height: 60,
        borderRadius: 12,
        backgroundColor: theme.colors.inputBackground,
        borderWidth: 1,
        borderColor: theme.colors.borderLight,
        textAlign: 'center',
        fontSize: 24,
        color: theme.colors.text,
        fontWeight: 'bold',
    },
    inputFilled: {
        borderColor: theme.colors.primary,
        backgroundColor: theme.colors.primary + '1A',
    },
    inputError: {
        borderColor: theme.colors.danger + '96',
    },
});

export default OtpInput;
