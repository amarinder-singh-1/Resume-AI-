# MiniLM model files

This folder contains the quantized ONNX conversion of [sentence-transformers/all-MiniLM-L6-v2](https://huggingface.co/sentence-transformers/all-MiniLM-L6-v2) from [Xenova/all-MiniLM-L6-v2 at 751bff3](https://huggingface.co/Xenova/all-MiniLM-L6-v2/tree/751bff37182d3f1213fa05d7196b954e230abad9). See [Apache 2.0](LICENSE.txt). The ONNX weights are unchanged. The local filename is shorter than the published filename.

| Local file | Published path | SHA-256 |
| --- | --- | --- |
| model.onnx | onnx/model_quantized.onnx | afdb6f1a0e45b715d0bb9b11772f032c399babd23bfc31fed1c170afc848bdb1 |
| tokenizer.json | tokenizer.json | da0e79933b9ed51798a3ae27893d3c5fa4a201126cef75586296df9b4d2c62a0 |

Run `python -m unittest test_phase3.SemanticTests` from the repository root after installing the Python dependencies. The model runs locally on CPU, compares English passages and produces 384-dimensional embeddings. It does not generate text or make hiring decisions.
