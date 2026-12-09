package hu.unideb.inf.email;

import jakarta.mail.BodyPart;
import jakarta.mail.Multipart;
import jakarta.mail.Session;
import jakarta.mail.internet.MimeMessage;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.context.MessageSource;
import org.springframework.context.i18n.LocaleContextHolder;
import org.springframework.mail.javamail.JavaMailSender;

import java.util.Locale;
import java.util.Properties;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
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
        mimeMessage.saveChanges();
        assertEquals("noreply@example.com", mimeMessage.getFrom()[0].toString());
        assertEquals("person@example.com", mimeMessage.getAllRecipients()[0].toString());
        assertEquals("StackTravel jelszo visszaallitasa", mimeMessage.getSubject());

        String html = extractHtmlContent(mimeMessage.getContent());
        assertNotNull(html);
        assertTrue(html.contains("https://example.com/reset?token=abc%2B%2F%3D"));
        assertTrue(html.contains("#1D1D58"));
        assertTrue(html.contains("#F79900"));
    }

    @Test
    void sendResetLinkFallsBackWhenResolvedMessagesAreNullOrBlank() throws Exception {
        Locale locale = Locale.ENGLISH;
        LocaleContextHolder.setLocale(locale);
        MimeMessage mimeMessage = new MimeMessage(Session.getInstance(new Properties()));
        when(mailSender.createMimeMessage()).thenReturn(mimeMessage);
        when(messageSource.getMessage(anyString(), any(), anyString(), eq(locale)))
                .thenAnswer(invocation -> {
                    String code = invocation.getArgument(0);
                    if ("password.reset.subject".equals(code)) {
                        return null;
                    }
                    if ("password.reset.body".equals(code)) {
                        return " ";
                    }
                    return invocation.getArgument(2);
                });

        sender.sendResetLink("person@example.com", "raw-token");

        mimeMessage.saveChanges();
        assertEquals("StackTravel jelszó visszaállítása", mimeMessage.getSubject());
        assertTrue(extractContent(mimeMessage.getContent(), "text/plain")
                .contains("Jelszó-visszaállítási kérelmet kaptunk."));
        verify(mailSender).send(mimeMessage);
    }

    private String extractHtmlContent(Object content) throws Exception {
        return extractContent(content, "text/html");
    }

    private String extractContent(Object content, String mimeType) throws Exception {
        if (content instanceof String text) {
            return text;
        }
        if (content instanceof Multipart multipart) {
            for (int i = 0; i < multipart.getCount(); i++) {
                BodyPart part = multipart.getBodyPart(i);
                if (part.isMimeType(mimeType)) {
                    return String.valueOf(part.getContent());
                }
                if (part.getContent() instanceof Multipart nested) {
                    String found = extractContent(nested, mimeType);
                    if (found != null) {
                        return found;
                    }
                }
            }
        }
        return null;
    }
}
