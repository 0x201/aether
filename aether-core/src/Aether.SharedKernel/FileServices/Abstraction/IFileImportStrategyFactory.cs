namespace Aether.SharedKernel.FileServices.Abstraction;

public interface IFileImportStrategyFactory<T>
{
    IFileImportStrategy<T> GetStrategy(FileType fileType);
}