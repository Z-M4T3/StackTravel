package hu.unideb.inf.repository;

import hu.unideb.inf.model.entity.Card;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface CardRepository extends JpaRepository<Card, Integer> {
    List<Card> findByCategory(String category);

    @Query("""
            SELECT c FROM Card c
            WHERE c.destination = :destination
            ORDER BY function('random')
            """)
    List<Card> findRandomByDestination(@Param("destination") String destination,
                                       Pageable pageable);

    @Query("""
            SELECT c FROM Card c
            WHERE c.destination = :destination
              AND c.category = :category
            ORDER BY function('random')
            """)
    List<Card> findRandomByDestinationAndCategory(@Param("destination") String destination,
                                                  @Param("category") String category,
                                                  Pageable pageable);
}
