package hu.unideb.inf.controller;

import hu.unideb.inf.model.dto.CategoryDto;
import hu.unideb.inf.service.CategoryService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.oauth2.jwt.Jwt;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertSame;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class CategoryRestControllerTest {
    @Mock
    private CategoryService categoryService;

    private CategoryRestController controller;
    private final Jwt jwt = Jwt.withTokenValue("token").header("alg", "none").subject("42").build();

    @BeforeEach
    void setUp() {
        controller = new CategoryRestController(categoryService);
    }

    @Test
    void addCategoryDelegatesRequest() {
        CategoryDto request = new CategoryDto("CITY", "city.png");
        when(categoryService.addCategory(request)).thenReturn(request);

        assertSame(request, controller.addCategory(jwt, request));
        verify(categoryService).addCategory(request);
    }

    @Test
    void getPhotoOfCategoryDelegatesName() {
        when(categoryService.getPhotoOfCategory("CITY")).thenReturn("city.png");

        org.junit.jupiter.api.Assertions.assertEquals("city.png", controller.getPhotoOfCategory(jwt, "CITY"));
        verify(categoryService).getPhotoOfCategory("CITY");
    }

    @Test
    void getAllCategoriesDelegates() {
        List<CategoryDto> categories = List.of(new CategoryDto("CITY", "city.png"));
        when(categoryService.getAllCategories()).thenReturn(categories);

        assertSame(categories, controller.getAllCategories(jwt));
        verify(categoryService).getAllCategories();
    }

    @Test
    void updatePhotoForCategoryDelegatesNameAndPath() {
        CategoryDto result = new CategoryDto("CITY", "new.png");
        when(categoryService.updatePhotoForCategory("CITY", "new.png")).thenReturn(result);

        assertSame(result, controller.updatePhotoForCategory(jwt, "CITY", "new.png"));
        verify(categoryService).updatePhotoForCategory("CITY", "new.png");
    }

    @Test
    void deleteByNameDelegatesName() {
        controller.deleteByName(jwt, "CITY");

        verify(categoryService).deleteByName("CITY");
    }
}
