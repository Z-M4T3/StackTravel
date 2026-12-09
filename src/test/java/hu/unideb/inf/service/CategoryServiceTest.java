package hu.unideb.inf.service;

import hu.unideb.inf.exceptions.CategoryAlreadyExistsException;
import hu.unideb.inf.exceptions.CategoryNotFoundException;
import hu.unideb.inf.mapper.EntityMapper;
import hu.unideb.inf.model.dto.CategoryDto;
import hu.unideb.inf.model.entity.Category;
import hu.unideb.inf.repository.CategoryRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.context.MessageSource;

import java.util.List;
import java.util.Locale;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class CategoryServiceTest {
    @Mock CategoryRepository categoryRepository;
    @Mock EntityMapper mapper;
    @Mock MessageSource messageSource;

    private CategoryService service;

    @BeforeEach
    void setUp() {
        service = new CategoryService(categoryRepository, mapper, messageSource);
        lenient().when(messageSource.getMessage(anyString(), any(Object[].class), any(Locale.class)))
                .thenAnswer(invocation -> invocation.getArgument(0) + ":" + invocation.getArgument(1));
    }

    @Test
    void addCategorySavesAndMapsCategory() {
        CategoryDto dto = new CategoryDto("FOOD", "food.png");
        Category entity = new Category("FOOD", "food.png");
        Category saved = new Category("FOOD", "food.png");
        CategoryDto resultDto = new CategoryDto("FOOD", "food.png");
        when(categoryRepository.existsById("FOOD")).thenReturn(false);
        when(mapper.dtoToCategory(dto)).thenReturn(entity);
        when(categoryRepository.save(entity)).thenReturn(saved);
        when(mapper.categoryToDto(saved)).thenReturn(resultDto);

        assertSame(resultDto, service.addCategory(dto));
        verify(categoryRepository).save(entity);
    }

    @Test
    void addCategoryRejectsDuplicateName() {
        CategoryDto dto = new CategoryDto("FOOD", null);
        when(categoryRepository.existsById("FOOD")).thenReturn(true);

        assertThrows(CategoryAlreadyExistsException.class, () -> service.addCategory(dto));
        verify(categoryRepository, never()).save(any(Category.class));
    }

    @Test
    void deleteByNameDeletesExistingCategory() {
        Category category = new Category("CITY", "city.png");
        when(categoryRepository.findById("CITY")).thenReturn(Optional.of(category));

        service.deleteByName("CITY");

        verify(categoryRepository).delete(category);
    }

    @Test
    void getAllCategoriesMapsEveryCategory() {
        Category category = new Category("CITY", "city.png");
        CategoryDto dto = new CategoryDto("CITY", "city.png");
        when(categoryRepository.findAll()).thenReturn(List.of(category));
        when(mapper.categoryToDto(category)).thenReturn(dto);

        assertEquals(List.of(dto), service.getAllCategories());
    }

    @Test
    void updateCategoryChangesPhotoAndSaves() {
        Category category = new Category("CITY", "old.png");
        CategoryDto dto = new CategoryDto("CITY", "new.png");
        when(categoryRepository.findById("CITY")).thenReturn(Optional.of(category));
        when(categoryRepository.save(category)).thenReturn(category);
        when(mapper.categoryToDto(category)).thenReturn(dto);

        assertSame(dto, service.updatePhotoForCategory("CITY", "new.png"));
        assertEquals("new.png", category.getPhoto());
        verify(categoryRepository).save(category);
    }

    @Test
    void getPhotoOfCategoryReturnsStoredPhoto() {
        Category category = new Category("CITY", "city.png");
        when(categoryRepository.findById("CITY")).thenReturn(Optional.of(category));

        assertEquals("city.png", service.getPhotoOfCategory("CITY"));
    }

    @Test
    void missingCategoryThrowsNotFoundException() {
        when(categoryRepository.findById("UNKNOWN")).thenReturn(Optional.empty());

        assertThrows(CategoryNotFoundException.class, () -> service.deleteByName("UNKNOWN"));
    }
}
