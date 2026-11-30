package hu.unideb.inf.service;

import hu.unideb.inf.email.PasswordResetEmailSender;
import hu.unideb.inf.exceptions.IncorrectPasswordException;
import hu.unideb.inf.exceptions.InvalidPasswordResetTokenException;
import hu.unideb.inf.exceptions.UserNotFoundException;
import hu.unideb.inf.model.entity.PasswordResetToken;
import hu.unideb.inf.model.entity.User;
import hu.unideb.inf.repository.PasswordResetTokenRepository;
import hu.unideb.inf.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.context.MessageSource;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.time.LocalDateTime;
import java.util.Locale;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class PasswordManagementServiceTest {
    @Mock UserRepository userRepository;
    @Mock PasswordResetTokenRepository tokenRepository;
    @Mock PasswordEncoder passwordEncoder;
    @Mock PasswordResetEmailSender emailSender;
    @Mock MessageSource messageSource;

    private PasswordManagementService service;

    @BeforeEach
    void setUp() {
        service = new PasswordManagementService(userRepository, tokenRepository,
                passwordEncoder, emailSender, messageSource);
        lenient().when(messageSource.getMessage(anyString(), any(Object[].class), any(Locale.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));
    }

    @Test
    void changePasswordUpdatesHashAndDeletesResetTokens() {
        User user = new User();
        user.setId(5);
        user.setPasswordHash("old-hash");
        when(userRepository.findById(5)).thenReturn(Optional.of(user));
        when(passwordEncoder.matches("old", "old-hash")).thenReturn(true);
        when(passwordEncoder.encode("new")).thenReturn("new-hash");

        service.changePassword(5, "old", "new");

        assertEquals("new-hash", user.getPasswordHash());
        verify(userRepository).save(user);
        verify(tokenRepository).deleteAllByUserId(5);
    }

    @Test
    void changePasswordRejectsWrongCurrentPassword() {
        User user = new User();
        user.setId(5);
        user.setPasswordHash("old-hash");
        when(userRepository.findById(5)).thenReturn(Optional.of(user));
        when(passwordEncoder.matches("wrong", "old-hash")).thenReturn(false);

        assertThrows(IncorrectPasswordException.class,
                () -> service.changePassword(5, "wrong", "new"));
        verify(userRepository, never()).save(any(User.class));
    }

    @Test
    void changePasswordRejectsMissingUser() {
        when(userRepository.findById(404)).thenReturn(Optional.empty());
        assertThrows(UserNotFoundException.class,
                () -> service.changePassword(404, "old", "new"));
    }

    @Test
    void resetPasswordWithValidTokenUpdatesUserPassword() {
        PasswordResetToken resetToken = new PasswordResetToken(
                "hash", 7, LocalDateTime.now().plusMinutes(10));
        User user = new User();
        user.setId(7);
        when(tokenRepository.findByTokenHashAndExpiresAtAfter(anyString(), any(LocalDateTime.class)))
                .thenReturn(Optional.of(resetToken));
        when(userRepository.findById(7)).thenReturn(Optional.of(user));
        when(passwordEncoder.encode("new")).thenReturn("new-hash");

        service.resetPassword("raw-token", "new");

        assertEquals("new-hash", user.getPasswordHash());
        verify(userRepository).save(user);
        verify(tokenRepository).deleteAllByUserId(7);
    }

    @Test
    void resetPasswordRejectsBlankToken() {
        assertThrows(InvalidPasswordResetTokenException.class,
                () -> service.resetPassword(" ", "new"));
    }

    @Test
    void resetPasswordRejectsNullToken() {
        assertThrows(InvalidPasswordResetTokenException.class,
                () -> service.resetPassword(null, "new"));
        verifyNoInteractions(tokenRepository, userRepository, passwordEncoder);
    }

    @Test
    void resetPasswordRejectsBlankNewPassword() {
        assertThrows(IllegalArgumentException.class,
                () -> service.resetPassword("raw-token", " "));
    }

    @Test
    void resetPasswordRejectsNullNewPassword() {
        assertThrows(IllegalArgumentException.class,
                () -> service.resetPassword("raw-token", null));
        verifyNoInteractions(tokenRepository, userRepository, passwordEncoder);
    }

    @Test
    void resetPasswordRejectsUnknownToken() {
        when(tokenRepository.findByTokenHashAndExpiresAtAfter(anyString(), any(LocalDateTime.class)))
                .thenReturn(Optional.empty());
        assertThrows(InvalidPasswordResetTokenException.class,
                () -> service.resetPassword("unknown", "new"));
    }

    @Test
    void requestPasswordResetCreatesTokenAndSendsEmailForKnownUser() {
        User user = new User();
        user.setId(9);
        user.setEmail("user@example.com");
        when(userRepository.findByEmail("user@example.com")).thenReturn(Optional.of(user));
        ArgumentCaptor<PasswordResetToken> tokenCaptor =
                ArgumentCaptor.forClass(PasswordResetToken.class);
        ArgumentCaptor<String> rawTokenCaptor = ArgumentCaptor.forClass(String.class);

        assertEquals("password.reset.request.accepted",
                service.requestPasswordReset("user@example.com"));

        verify(tokenRepository).deleteAllByUserId(9);
        verify(tokenRepository).save(tokenCaptor.capture());
        verify(emailSender).sendResetLink(eq("user@example.com"), rawTokenCaptor.capture());
        PasswordResetToken savedToken = tokenCaptor.getValue();
        assertEquals(9, savedToken.getUserId());
        assertTrue(savedToken.getTokenHash().matches("[0-9a-f]{64}"));
        assertTrue(savedToken.getExpiresAt().isAfter(LocalDateTime.now()));
        assertFalse(rawTokenCaptor.getValue().isBlank());
    }

    @Test
    void requestPasswordResetDoesNothingForUnknownEmailButReturnsAcceptedMessage() {
        when(userRepository.findByEmail("unknown@example.com")).thenReturn(Optional.empty());

        assertEquals("password.reset.request.accepted",
                service.requestPasswordReset("unknown@example.com"));
        verifyNoInteractions(tokenRepository, emailSender);
    }

    @Test
    void requestPasswordResetHandlesBlankEmail() {
        assertEquals("password.reset.request.accepted",
                service.requestPasswordReset(" "));
        verifyNoInteractions(tokenRepository, emailSender);
    }

    @Test
    void requestPasswordResetHandlesNullEmail() {
        assertEquals("password.reset.request.accepted",
                service.requestPasswordReset(null));
        verifyNoInteractions(userRepository, tokenRepository, emailSender);
    }
}
