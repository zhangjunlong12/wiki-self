import React, { useState, useRef, useCallback } from 'react';
import { View, Text, StyleSheet, Pressable, Animated, Easing } from 'react-native';
import { Audio } from 'expo-av';
import { speechService } from '../services/speech';
import { colors, spacing, typography } from '../constants/theme';

interface VoiceInputProps {
  onTranscript: (text: string) => void;
}

export function VoiceInput({ onTranscript }: VoiceInputProps) {
  const [isRecording, setIsRecording] = useState(false);
  const [duration, setDuration] = useState(0);
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const durationInterval = useRef<NodeJS.Timeout | null>(null);
  const soundRef = useRef<Audio.Recording | null>(null);

  const startPulse = useCallback(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.3,
          duration: 600,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 600,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    ).start();
  }, [pulseAnim]);

  const stopPulse = useCallback(() => {
    pulseAnim.stopAnimation();
    pulseAnim.setValue(1);
  }, [pulseAnim]);

  const startRecording = useCallback(async () => {
    try {
      const permission = await Audio.requestPermissionsAsync();
      if (!permission.granted) {
        return;
      }

      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
      });

      const { recording } = await Audio.Recording.createAsync(
        Audio.RecordingOptionsPresets.HIGH_QUALITY
      );
      soundRef.current = recording;
      setIsRecording(true);
      setDuration(0);

      durationInterval.current = setInterval(() => {
        setDuration(d => d + 1);
      }, 1000);

      startPulse();

      // Start speech recognition
      speechService.startListening(
        (result) => {
          onTranscript(result.transcript);
        },
        (error) => {
          console.log('Speech error:', error);
        }
      );
    } catch (error) {
      console.log('Failed to start recording:', error);
    }
  }, [onTranscript, startPulse]);

  const stopRecording = useCallback(async () => {
    if (!soundRef.current) return;

    try {
      setIsRecording(false);
      stopPulse();

      if (durationInterval.current) {
        clearInterval(durationInterval.current);
        durationInterval.current = null;
      }

      await soundRef.current.stopAndUnloadAsync();
      speechService.stopListening();
      soundRef.current = null;
    } catch (error) {
      console.log('Failed to stop recording:', error);
    }
  }, [stopPulse]);

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <Pressable
      onPressIn={startRecording}
      onPressOut={stopRecording}
      style={styles.container}
    >
      <Animated.View
        style={[
          styles.button,
          isRecording && styles.buttonRecording,
          { transform: [{ scale: isRecording ? pulseAnim : 1 }] },
        ]}
      >
        <Text style={styles.icon}>{isRecording ? '⏹' : '🎤'}</Text>
      </Animated.View>
      {isRecording && (
        <View style={styles.durationBadge}>
          <Text style={styles.durationText}>{formatDuration(duration)}</Text>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
  },
  button: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.cardBackground,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: colors.border,
  },
  buttonRecording: {
    backgroundColor: colors.voice + '20',
    borderColor: colors.voice,
  },
  icon: {
    fontSize: 20,
  },
  durationBadge: {
    position: 'absolute',
    bottom: -4,
    backgroundColor: colors.voice,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
  },
  durationText: {
    ...typography.caption,
    color: '#FFFFFF',
    fontSize: 10,
  },
});
