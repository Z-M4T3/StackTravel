package hu.unideb.inf.config;

import hu.unideb.inf.Main;
import io.github.cdimascio.dotenv.Dotenv;
import io.github.cdimascio.dotenv.DotenvBuilder;
import io.github.cdimascio.dotenv.DotenvEntry;
import org.junit.jupiter.api.Test;
import org.springframework.boot.SpringApplication;
import org.springframework.context.ConfigurableApplicationContext;
import org.mockito.MockedStatic;

import java.lang.reflect.Constructor;
import java.lang.reflect.Method;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.mockStatic;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class DotenvConfigTest {
    @Test
    void loadsMissingPropertiesPreservesExistingOnesAndStartsApplication() throws Exception {
        String key = "stacktravel.dotenv.coverage.test";
        String previousValue = System.getProperty(key);
        System.clearProperty(key);

        DotenvBuilder builder = mock(DotenvBuilder.class);
        Dotenv dotenv = mock(Dotenv.class);
        String[] args = new String[0];
        when(builder.ignoreIfMissing()).thenReturn(builder);
        when(builder.load()).thenReturn(dotenv);
        when(dotenv.entries()).thenReturn(Set.of(new DotenvEntry(key, "dotenv-value")));

        try (MockedStatic<Dotenv> dotenvMock = mockStatic(Dotenv.class);
             MockedStatic<SpringApplication> springApplicationMock = mockStatic(SpringApplication.class)) {
            dotenvMock.when(Dotenv::configure).thenReturn(builder);
            springApplicationMock.when(() -> SpringApplication.run(Main.class, args))
                    .thenReturn(mock(ConfigurableApplicationContext.class));

            Class<?> configClass = Class.forName("hu.unideb.inf.config.DotenvConfig");
            Method load = configClass.getMethod("load");
            load.invoke(null);
            assertEquals("dotenv-value", System.getProperty(key));

            System.setProperty(key, "system-property-value");
            load.invoke(null);
            assertEquals("system-property-value", System.getProperty(key));

            Constructor<?> configConstructor = configClass.getDeclaredConstructor();
            configConstructor.setAccessible(true);
            configConstructor.newInstance();

            Main.class.getDeclaredConstructor().newInstance();
            Main.main(args);
            springApplicationMock.verify(() -> SpringApplication.run(Main.class, args));
        } finally {
            if (previousValue == null) {
                System.clearProperty(key);
            } else {
                System.setProperty(key, previousValue);
            }
        }
    }
}
