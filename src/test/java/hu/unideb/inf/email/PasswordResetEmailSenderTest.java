package hu.unideb.inf.email;

import jakarta.mail.Session;
import jakarta.mail.internet.MimeMessage;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.context.MessageSource;
import org.springframework.context.i18n.LocaleContextHolder;
import org.springframework.mail.javamail.JavaMailSender;

import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import java.util.Locale;
import java.util.Properties;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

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
    void sendResetLinkSendsStyledLocalizedHtmlEmailWithEncodedToken() throws Exception {
        Locale locale = Locale.forLanguageTag("hu-HU");
        LocaleContextHolder.setLocale(locale);
        MimeMessage mimeMessage = new MimeMessage(Session.getInstance(new Properties()));
        when(mailSender.createMimeMessage()).thenReturn(mimeMessage);
        when(messageSource.getMessage(anyString(), any(), anyString(), eq(locale)))
                .thenAnswer(invocation -> invocation.getArgument(2));
        when(messageSource.getMessage(eq("password.reset.subject"), eq(null), anyString(), eq(locale)))
                .thenReturn("StackTravel jelszo visszaallitasa");
        when(messageSource.getMessage(
                eq("password.reset.body"),
                eq(new Object[]{"https://example.com/reset?token=abc%2B%2F%3D"}),
                anyString(),
                eq(locale)))
                .thenReturn("Reset instructions");

        sender.sendResetLink("person@example.com", "abc+/=");

        verify(mailSender).send(mimeMessage);
        assertEquals("noreply@example.com", mimeMessage.getFrom()[0].toString());
        assertEquals("person@example.com", mimeMessage.getAllRecipients()[0].toString());
        assertEquals("StackTravel jelszo visszaallitasa", mimeMessage.getSubject());

        ByteArrayOutputStream out = new ByteArrayOutputStream();
        mimeMessage.writeTo(out);
        String raw = out.toString(StandardCharsets.UTF_8);
        assertTrue(raw.contains("text/html"));
        assertTrue(raw.contains("https://example.com/reset?token=abc%2B%2F%3D"));
        assertTrue(raw.contains("#1D1D58"));
        assertTrue(raw.contains("#F79900"));
    }
}
