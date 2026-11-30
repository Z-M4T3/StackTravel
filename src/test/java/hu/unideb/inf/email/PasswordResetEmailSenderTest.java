package hu.unideb.inf.email;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.context.MessageSource;
import org.springframework.context.i18n.LocaleContextHolder;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;

import java.util.Locale;

import static org.junit.jupiter.api.Assertions.assertArrayEquals;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

class PasswordResetEmailSenderTest {
    private final JavaMailSender mailSender = mock(JavaMailSender.class);
    private final MessageSource messageSource = mock(MessageSource.class);
    private final PasswordResetEmailSender sender =
            new PasswordResetEmailSender(mailSender, messageSource,
                    "noreply@example.com", "https://example.com/reset");

    @AfterEach
    void clearLocale() {
        LocaleContextHolder.resetLocaleContext();
    }

    @Test
    void sendResetLinkSendsLocalizedEmailWithEncodedToken() {
        Locale locale = Locale.forLanguageTag("hu-HU");
        LocaleContextHolder.setLocale(locale);
        when(messageSource.getMessage("password.reset.subject", null, locale))
                .thenReturn("Subject");
        when(messageSource.getMessage(eq("password.reset.body"),
                eq(new Object[]{"https://example.com/reset?token=abc%2B%2F%3D"}), eq(locale)))
                .thenReturn("Reset instructions");

        sender.sendResetLink("person@example.com", "abc+/=");

        var captor = org.mockito.ArgumentCaptor.forClass(SimpleMailMessage.class);
        verify(mailSender).send(captor.capture());
        SimpleMailMessage sent = captor.getValue();
        assertEquals("noreply@example.com", sent.getFrom());
        assertArrayEquals(new String[]{"person@example.com"}, sent.getTo());
        assertEquals("Subject", sent.getSubject());
        assertEquals("Reset instructions", sent.getText());
    }
}
