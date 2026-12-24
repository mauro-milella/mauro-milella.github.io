---
title: "Sorting algorithms"
date: 2026-02-24
description: "A small C framework for benchmarking sorting algorithms and their optimisations, written as a workshop for the Algorithms and Data Structures course at the University of Ferrara."
image: res/images/sorting-algorithms.webp
tags: [c, algorithms, benchmarking, teaching]
---

![Running time of insertion sort, merge sort, hybrid insertion-merge sort, quick sort and tim sort on inputs of size up to 1000](res/images/sorting-algorithms.webp)

*Sorting algorithms* is one of the two workshops I prepared for the Algorithms and Data Structures course at the University of Ferrara.
It is a modular benchmarking framework, written in C, for comparing sorting algorithms and the optimisations that make them faster in practice.

**[See the code on GitHub](https://github.com/mauro-milella/sorting-algorithms)**

## :fas fa-list-ol: algorithms

- insertion sort
- merge sort, and a hybrid insertion-merge sort
- quick sort, with median-of-three partition, tail-recursive, and a hybrid insertion-quick sort
- heap sort
- tim sort
- introspective sort

Some of them, such as tim sort, are designed to exploit patterns already present in the data, so the way test inputs are generated can be customised too.

## :fas fa-gears: how it works

A configuration file says which algorithms to run, on which input sizes, how many times and with which random seed.
For each algorithm, the benchmark generates a random input, measures the running time, checks that the output is really sorted, repeats, and keeps the average.

The benchmark does not know in advance which algorithm it runs, how inputs are made or how results are checked: it exposes these three steps as interfaces, and the sorting module implements them.
This is what makes the framework easy to extend, for example to benchmark other algorithms or the operations of a data structure.

The running times are written as a matrix in the results folder and, if gnuplot is installed, also drawn as a plot like the one above.

## :fas fa-terminal: try it

1. Fill a configuration file following `config/config.toml.example`.
2. Run `make`.
3. Run the program, passing the path of your configuration file.
