package paths.authoring;

import java.util.List;
import org.assemblyengine.authoring.api.*;
import org.assemblyengine.extension.api.Name;

public final class Library implements Authoring {
  @Override
  public void register(AuthoringRegistry registry) {
    Name path = new Name("path");
    registry.solver(new SolverDeclaration(new Name("pave"), List.of(path), new Pave()));
  }
}
