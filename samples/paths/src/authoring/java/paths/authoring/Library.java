package paths.authoring;

import java.util.List;
import org.assemblyengine.authoring.api.*;
import org.assemblyengine.extension.api.*;

public final class Library implements Authoring {
  @Override
  public void register(AuthoringRegistry registry) {
    Name path = new Name("path");
    registry.solver(new SolverDeclaration(new Name("pave"), List.of(path), new Pave()));
    registry.survey(
        new SurveyDeclaration(
            new Name("find_path"),
            List.of(FindPath.NAME),
            List.of(
                FindPath.NAME.withPresentation(
                    MemberPresentation.builder().label("Name of the path").build())),
            new FindPath()));
  }
}
